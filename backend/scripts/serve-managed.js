import { fork } from 'node:child_process';
import { copyFile, chmod, mkdir, open, readFile, realpath, rm, stat } from 'node:fs/promises';
import { once } from 'node:events';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { config } from '../src/config/env.js';
import { pool } from '../src/config/database.js';
import { createSystemUpdater, runProgram } from '../src/services/systemUpdateEngine.js';
import { applyUpdateMigrations, postgresBackupEnvironment } from '../src/services/systemUpdateMigrations.js';
import { HttpError } from '../src/services/httpError.js';
import { createUpdateMaintenanceApp } from '../src/services/systemUpdateMaintenance.js';

const root = await realpath(fileURLToPath(new URL('../..', import.meta.url)));
// Preflight for a newly checked-out manager: validate imports without starting any processes.
if (process.argv.includes('--validate')) process.exit(0);
let child = null, deliberateStop = false, shuttingDown = false, applying = false, updater, managerLock;
let maintenanceServer = null;
const pendingReady = new Map();
const shortError = (error) => error instanceof HttpError ? error.message : 'Bộ cập nhật gặp lỗi; kiểm tra nhật ký máy chủ.';

async function stop() {
  const target = child;
  deliberateStop = true;
  child = null;
  if (target && target.exitCode === null && target.signalCode === null) {
    const exited = once(target, 'exit');
    target.kill('SIGTERM');
    const timer = setTimeout(() => target.kill('SIGKILL'), 12000);
    try { await exited; } finally { clearTimeout(timer); }
  }
  deliberateStop = false;
  if (updater && !shuttingDown && !maintenanceServer) {
    maintenanceServer = createUpdateMaintenanceApp(readStatus).listen(config.port, '127.0.0.1');
    await once(maintenanceServer, 'listening');
  }
}

async function start(commit) {
  await runProgram(process.execPath, [join(root, 'backend/scripts/serve-managed.js'), '--validate'], { timeout: 5000 });
  await closeMaintenance();
  child = fork(join(root, 'backend/src/app.js'), [], {
    cwd: join(root, 'backend'), stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
    env: { ...process.env, MOOZ_MANAGED: '1', MOOZ_RUNNING_COMMIT: commit, MOOZ_MAINTENANCE: '1' },
  });
  const target = child;
  child.on('message', (message) => {
    if (message?.type === 'mooz:ready:ack') {
      pendingReady.get(message.id)?.();
      return;
    }
    if (message?.type === 'mooz:update:request') void handleRequest(target, message);
  });
  child.once('exit', () => {
    if (!deliberateStop && !shuttingDown && !applying) {
      console.error('MooZ: tiến trình website dừng; để systemd khởi động lại bộ quản lý.');
      process.exitCode = 1;
      void shutdown(1);
    }
  });
}

async function closeMaintenance() {
  if (!maintenanceServer) return;
  const server = maintenanceServer;
  maintenanceServer = null;
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
}

async function readStatus() {
  return { enabled: config.updateEnabled, managed: true, configured: Boolean(updater),
    ...(updater ? await updater.status() : { repository: 'https://github.com/mktminhqpbga-glitch/web-oder-trung.git',
      branch: 'main', current_commit: process.env.MOOZ_RUNNING_COMMIT ?? null, busy: false, job: null, history: [], last_check: null }),
    setup_message: updater ? null : 'Chưa bật MOOZ_UPDATE_ENABLED và cấu hình thư mục backup ngoài repo.' };
}

async function health(commit) {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (!child || child.exitCode !== null || child.signalCode !== null) throw new Error('Ứng dụng không khởi động được.');
    try {
      const response = await fetch(`http://127.0.0.1:${config.port}/health`, { signal: AbortSignal.timeout(1000) });
      const data = await response.json();
      if (response.ok && data.status === 'ok' && data.release_commit === commit && data.maintenance === true) return;
    } catch { /* The candidate is not listening yet. */ }
    await delay(200);
  }
  throw new Error('Kiểm tra sức khỏe không đạt.');
}

async function release() {
  const id = String(Date.now());
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pendingReady.delete(id); reject(new Error('Không mở được chế độ phục vụ.')); }, 5000);
    pendingReady.set(id, () => { clearTimeout(timer); pendingReady.delete(id); resolve(); });
    child.send({ type: 'mooz:ready', id });
  });
}

async function backup(id, stateDir) {
  const folder = join(stateDir, 'backups', id);
  await mkdir(folder, { recursive: true, mode: 0o700 });
  const file = join(folder, 'database.dump');
  await runProgram('pg_dump', ['--format=custom', '--no-owner', '--no-acl', '--file', file], {
    env: postgresBackupEnvironment(process.env.MOOZ_BACKUP_DATABASE_URL?.trim() || config.databaseUrl), timeout: 600000,
  });
  await chmod(file, 0o600);
  if (!(await stat(file)).size) throw new Error('Bản sao lưu database rỗng.');
  try { await copyFile(process.env.MOOZ_ENV_FILE || join(root, '.env'), join(folder, 'environment.env')); await chmod(join(folder, 'environment.env'), 0o600); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  return 'backups/' + id;
}

async function handleRequest(sender, message) {
  if (sender !== child || !sender?.connected) return;
  let data, error, status;
  try {
    if (message.command === 'status') {
      data = await readStatus();
    } else {
      if (!updater) throw new HttpError(409, 'Bộ cập nhật chưa được cấu hình trên máy chủ.');
      if (message.command === 'check') data = await updater.check();
      else if (message.command === 'apply') data = { job: await updater.queue(message.data, message.data.user_id) };
      else throw new HttpError(400, 'Thao tác cập nhật không hợp lệ.');
    }
  } catch (failure) { error = shortError(failure); status = failure.status ?? 503; }
  if (sender.connected) sender.send({ type: 'mooz:update:reply', id: message.id, data, error, status });
  if (message.command === 'apply' && data?.job) {
    applying = true;
    // The request is acknowledged before the current HTTP process is stopped.
    setTimeout(() => {
      void updater.apply(data.job.id).then(async (result) => {
        applying = false;
        // The recommended systemd unit restarts this supervisor too, loading its new code.
        if (result.status === 'succeeded' && process.env.MOOZ_UPDATE_RESTART_SUPERVISOR === 'true') await shutdown();
      }).catch((failure) => console.error('MooZ update:', shortError(failure))).finally(() => { applying = false; });
    }, 500);
  }
}

async function shutdown(code = 0) {
  if (shuttingDown) return;
  shuttingDown = true;
  await stop();
  await closeMaintenance();
  await pool?.end();
  if (managerLock) { await managerLock.close(); await rm(join(updater.stateDir, 'manager.lock'), { force: true }); }
  process.exit(code);
}

try {
  if (config.updateEnabled) {
    if (!config.databaseUrl || (config.sessionCookieSecret?.length ?? 0) < 32) {
      throw new Error('Cập nhật cần PostgreSQL và SESSION_COOKIE_SECRET ổn định ít nhất 32 ký tự.');
    }
    updater = await createSystemUpdater({ root, stateDir: process.env.MOOZ_UPDATE_STATE_DIR, hooks: {
      stop, start, health, release, backup,
      preflight: async () => {
        try { await runProgram('pg_dump', ['--version']); }
        catch { throw new HttpError(409, 'Máy chủ cần pg_dump tương thích PostgreSQL để sao lưu trước cập nhật.'); }
      },
      install: (checkout) => runProgram('npm', ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
        { cwd: join(checkout, 'backend'), timeout: 600000, env: { npm_config_cache: join(updater.stateDir, 'npm-cache') } }),
      migrate: (checkout) => applyUpdateMigrations(checkout, config.databaseUrl),
    } });
    const lockFile = join(updater.stateDir, 'manager.lock');
    try { managerLock = await open(lockFile, 'wx', 0o600); }
    catch (error) {
      if (error.code !== 'EEXIST') throw error;
      const pid = Number(await readFile(lockFile, 'utf8'));
      if (!Number.isInteger(pid) || pid < 1) throw new Error('Khóa quản lý không hợp lệ; cần vận hành kiểm tra.');
      try { process.kill(pid, 0); throw new Error('Đã có một bộ quản lý cập nhật đang chạy.'); }
      catch (failure) { if (failure.code !== 'ESRCH') throw failure; }
      await rm(lockFile);
      managerLock = await open(lockFile, 'wx', 0o600);
    }
    await managerLock.writeFile(String(process.pid));
    await updater.recover();
  }
  const commit = (await runProgram('git', ['rev-parse', 'HEAD'], { cwd: root })).stdout.trim();
  await start(commit);
  await health(commit);
  await release();
  for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => void shutdown());
  console.log('MooZ: website đang chạy qua bộ quản lý cập nhật.');
} catch (error) {
  console.error('MooZ managed startup:', error.message);
  await shutdown(1);
}
