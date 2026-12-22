import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, open, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises';
import { isAbsolute, join, relative } from 'node:path';
import { promisify } from 'node:util';
import { HttpError } from './httpError.js';

const execute = promisify(execFile);
export const updateRepository = 'https://github.com/mktminhqpbga-glitch/web-oder-trung.git';
export const updateBranch = 'main';
export const commitPattern = /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/;
const activeStates = new Set(['queued', 'checking', 'stopping', 'backing_up', 'applying', 'installing', 'migrating', 'verifying', 'rolling_back']);
const migrationName = /^database\/migrations\/\d{8}_\d{3}_[a-z0-9_]+\.sql$/;

export async function runProgram(program, args, options = {}) {
  return execute(program, args, {
    timeout: 60000, maxBuffer: 4 * 1024 * 1024,
    ...options, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', ...options.env },
  });
}

function protectedPath(path) {
  const parts = path.split('/');
  return !path || isAbsolute(path) || path.includes('\\') || /[\x00-\x1f\x7f]/.test(path) ||
    parts.some((part) => ['.', '..', '.git', 'node_modules', '.venv', 'uploads', 'storage', 'backups', 'data'].includes(part) ||
      ((part === '.env' || part.startsWith('.env.')) && part !== '.env.example'));
}

export function parseUpdateDiff(raw) {
  const fields = raw.split('\0');
  const files = [];
  for (let i = 0; i < fields.length - 1; i += 2) {
    const match = fields[i].match(/^:(\d{6}) (\d{6}) [0-9a-f]+ [0-9a-f]+ ([AMD])$/);
    const path = fields[i + 1];
    if (!match || protectedPath(path) || [match[1], match[2]].some((mode) => !['000000', '100644', '100755'].includes(mode))) {
      throw new HttpError(409, 'Bản mới chứa đường dẫn dữ liệu riêng, symlink hoặc kiểu file chưa hỗ trợ.');
    }
    if (path.startsWith('database/migrations/') && path.endsWith('.sql') &&
        (!migrationName.test(path) || match[3] !== 'A')) {
      throw new HttpError(409, 'Migration đã phát hành không được sửa/xóa; cần thêm migration mới.');
    }
    files.push({ path, status: match[3] });
  }
  if (files.length > 2000) throw new HttpError(409, 'Bản cập nhật quá lớn để áp dụng tự động.');
  return files;
}

function sameRepository(actual, expected) {
  const normalize = (value) => value.trim().replace(/^git@github\.com:/, 'https://github.com/').replace(/\.git$/, '');
  return normalize(actual) === normalize(expected);
}

export async function createSystemUpdater({ root, stateDir, repository = updateRepository, hooks }) {
  root = await realpath(root);
  if (!stateDir || !isAbsolute(stateDir)) throw new Error('MOOZ_UPDATE_STATE_DIR phải là đường dẫn tuyệt đối ngoài repo.');
  await mkdir(stateDir, { recursive: true, mode: 0o700 });
  stateDir = await realpath(stateDir);
  const rel = relative(root, stateDir);
  if (!rel || (!rel.startsWith('..' + '/') && rel !== '..' && !isAbsolute(rel))) {
    throw new Error('Thư mục trạng thái/backup phải nằm ngoài repo.');
  }
  const statePath = join(stateDir, 'state.json');
  let busy = false;
  let state;
  try { state = JSON.parse(await readFile(statePath, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    state = { last_check: null, job: null, history: [] };
  }
  const git = async (...args) => (await runProgram('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd: root })).stdout;
  const head = async () => (await git('rev-parse', 'HEAD')).trim();
  const persist = async () => {
    const temp = statePath + '.' + randomUUID();
    await writeFile(temp, JSON.stringify(state), { mode: 0o600 });
    await rename(temp, statePath);
  };
  const log = async (status, message) => {
    state.job.status = status;
    state.job.logs.push({ at: new Date().toISOString(), message });
    state.job.logs = state.job.logs.slice(-100);
    await persist();
  };
  async function locked(work) {
    if (busy) throw new HttpError(409, 'Đang kiểm tra hoặc cập nhật hệ thống.');
    busy = true;
    let lock;
    try {
      lock = await open(join(stateDir, 'update.lock'), 'wx', 0o600);
      await lock.writeFile(String(process.pid));
      return await work();
    } catch (error) {
      if (error.code === 'EEXIST') throw new HttpError(409, 'Một tiến trình cập nhật khác đang hoạt động.');
      throw error;
    } finally {
      if (lock) { await lock.close(); await rm(join(stateDir, 'update.lock')); }
      busy = false;
    }
  }
  async function verifyCheckout() {
    if ((await git('rev-parse', '--show-toplevel')).trim() !== root ||
        (await git('symbolic-ref', '--short', 'HEAD')).trim() !== updateBranch) {
      throw new HttpError(409, 'Bộ cập nhật chỉ hoạt động trên checkout nhánh main của repo gốc.');
    }
    const urls = (await git('remote', 'get-url', '--all', 'origin')).trim().split('\n');
    if (urls.length !== 1 || !sameRepository(urls[0], repository)) {
      throw new HttpError(409, 'Origin không khớp repo gốc đã cố định.');
    }
    if ((await git('status', '--porcelain=v1', '--untracked-files=all')).trim()) {
      throw new HttpError(409, 'Máy chủ có thay đổi mã cục bộ. Cần xử lý trước khi cập nhật để tránh ghi đè.');
    }
  }
  async function inspect() {
    await verifyCheckout();
    const current = await head();
    try {
      // Existing Git object storage is reused. No clone, ZIP download or force update.
      await git('fetch', '--no-tags', '--no-recurse-submodules', 'origin',
        'refs/heads/main:refs/remotes/origin/main');
    } catch { throw new HttpError(502, 'Không lấy được bản mới từ repo gốc. Kiểm tra kết nối/quyền đọc của máy chủ.'); }
    const target = (await git('rev-parse', 'refs/remotes/origin/main^{commit}')).trim();
    try { await git('merge-base', '--is-ancestor', current, target); }
    catch { throw new HttpError(409, 'Lịch sử main bị phân nhánh hoặc viết lại; không tự ghi đè/đi lùi phiên bản.'); }
    const files = parseUpdateDiff(await git('diff', '--raw', '--no-abbrev', '-z', '--no-renames', current, target, '--'));
    const migrations = files.filter((file) => migrationName.test(file.path)).map((file) => file.path);
    if (files.some((file) => file.path === 'database/schema.sql') && !migrations.length) {
      throw new HttpError(409, 'Schema thay đổi nhưng chưa có migration mới. Không tự chạy lại schema/seed lên dữ liệu thật.');
    }
    if (files.some((file) => file.path.startsWith('crawler-tool/'))) {
      throw new HttpError(409, 'Bản mới đổi crawler riêng; chưa hỗ trợ tự khởi động lại service Python.');
    }
    const dependenciesChanged = files.some((file) => ['backend/package.json', 'backend/package-lock.json'].includes(file.path));
    const plan = {
      current_commit: current, target_commit: target, has_update: current !== target,
      checked_at: new Date().toISOString(), files, migrations, dependencies_changed: dependenciesChanged,
    };
    state.last_check = plan;
    await persist();
    return plan;
  }
  function validateRequest(input) {
    if (!commitPattern.test(input?.current_commit ?? '') || !commitPattern.test(input?.target_commit ?? '')) {
      throw new HttpError(400, 'Cần mã commit hiện tại và commit đích hợp lệ.');
    }
    if (!state.last_check?.has_update || state.last_check.current_commit !== input.current_commit ||
        state.last_check.target_commit !== input.target_commit) {
      throw new HttpError(409, 'Hãy kiểm tra lại bản mới trước khi cập nhật.');
    }
    if (busy || activeStates.has(state.job?.status)) throw new HttpError(409, 'Đã có một lượt cập nhật đang chạy.');
  }
  async function finish(status, error = null) {
    state.job.status = status;
    state.job.last_error = error;
    state.job.finished_at = new Date().toISOString();
    state.history = [structuredClone(state.job), ...state.history].slice(0, 10);
    await persist();
    return structuredClone(state.job);
  }
  const api = {
    root, stateDir,
    async status() {
      return { repository: updateRepository, branch: updateBranch, current_commit: await head(),
        busy: busy || activeStates.has(state.job?.status), ...structuredClone(state) };
    },
    check: async () => {
      if (activeStates.has(state.job?.status)) throw new HttpError(409, 'Đang có một lượt cập nhật hoạt động.');
      return locked(inspect);
    },
    validateRequest,
    async queue(input, userId) {
      validateRequest(input);
      state.job = { id: randomUUID(), from_commit: input.current_commit, target_commit: input.target_commit,
        requested_by: userId, status: 'queued', started_at: new Date().toISOString(), finished_at: null,
        files: state.last_check.files, logs: [], last_error: null };
      await persist();
      return structuredClone(state.job);
    },
    async apply(jobId) {
      return locked(async () => {
        if (state.job?.id !== jobId || state.job.status !== 'queued') throw new HttpError(409, 'Lượt cập nhật không còn hợp lệ.');
        const job = state.job;
        let stopped = false, changed = false;
        try {
          await log('checking', 'Đang xác minh lại repo và bản đã chọn.');
          const plan = await inspect();
          if (plan.current_commit !== job.from_commit || plan.target_commit !== job.target_commit || !plan.has_update) {
            throw new HttpError(409, 'Repo đã có thay đổi khác. Hãy kiểm tra và chọn lại bản mới.');
          }
          // Check JS syntax before interrupting customers; use a temporary file outside the checkout.
          const syntaxFile = join(stateDir, 'syntax-check.mjs');
          const browserSyntaxFile = join(stateDir, 'browser-syntax-check.cjs');
          try {
            for (const file of plan.files.filter((file) => file.status !== 'D' && file.path.endsWith('.js'))) {
              await writeFile(syntaxFile, await git('show', `${plan.target_commit}:${file.path}`), { mode: 0o600 });
              await runProgram(process.execPath, ['--check', syntaxFile]);
            }
            if (plan.files.some((file) => file.path === 'backend/public/index.html' && file.status !== 'D')) {
              const html = await git('show', `${plan.target_commit}:backend/public/index.html`);
              const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
              if (!scripts.length) throw new HttpError(409, 'File giao diện mới thiếu phần script nội tuyến.');
              for (const [, script] of scripts) {
                await writeFile(browserSyntaxFile, script, { mode: 0o600 });
                await runProgram(process.execPath, ['--check', browserSyntaxFile]);
              }
            }
          } finally {
            await rm(syntaxFile, { force: true });
            await rm(browserSyntaxFile, { force: true });
          }
          if (hooks.preflight) await hooks.preflight(plan);
          await log('stopping', 'Tạm dừng website và chờ các yêu cầu đang xử lý hoàn tất.');
          stopped = true;
          await hooks.stop();
          await log('backing_up', 'Đang sao lưu database và cấu hình riêng.');
          job.backup = await hooks.backup(job.id, stateDir);
          await log('applying', 'Git đang áp dụng các file thêm/sửa/xóa.');
          // Only changed tracked paths are rewritten by Git. Private files are excluded above.
          changed = true;
          await git('reset', '--hard', plan.target_commit);
          if (plan.dependencies_changed) {
            await log('installing', 'Cấu hình thư viện đổi; đang đồng bộ thư viện backend.');
            await hooks.install(root);
          }
          await log('migrating', 'Kiểm tra checksum và chỉ áp dụng migration chưa chạy.');
          job.applied_migrations = await hooks.migrate(root);
          await log('verifying', 'Khởi động bản mới trong chế độ bảo trì và kiểm tra sức khỏe.');
          await hooks.start(plan.target_commit);
          await hooks.health(plan.target_commit);
          await log('verifying', 'Bản mới hoạt động; đang mở lại website.');
          await hooks.release();
          stopped = false;
          state.last_check = null;
          await log('succeeded', 'Cập nhật hoàn tất. Dữ liệu và cấu hình riêng được giữ nguyên.');
          return finish('succeeded');
        } catch (error) {
          const reason = error instanceof HttpError ? error.message : 'Cập nhật không hoàn tất ở bước ' + job.status + '.';
          if (stopped) {
            await log('rolling_back', 'Đang khôi phục mã nguồn và khởi động lại bản trước.');
            try {
              await hooks.stop();
              if (changed) {
                await git('reset', '--hard', job.from_commit);
                if (state.last_check?.dependencies_changed) await hooks.install(root);
              }
              await hooks.start(job.from_commit);
              await hooks.health(job.from_commit);
              await hooks.release();
              job.rolled_back = true;
              job.database_migrations_retained = Boolean(job.applied_migrations?.length);
            } catch {
              await hooks.stop().catch(() => {});
              await log('rollback_failed', 'Chưa khôi phục được website; bản sao lưu được giữ lại để vận hành kiểm tra.');
              return finish('rollback_failed', reason);
            }
          }
          await log('failed', reason);
          return finish('failed', reason);
        }
      });
    },
    async recover() {
      if (!activeStates.has(state.job?.status)) return;
      // Called only after the supervisor owns its exclusive process lock.
      await rm(join(stateDir, 'update.lock'), { force: true });
      await locked(async () => {
        await verifyCheckout();
        const current = await head();
        if (![state.job.from_commit, state.job.target_commit].includes(current)) {
          throw new Error('Không thể tự phục hồi một checkout ngoài phiên cập nhật đã ghi nhận.');
        }
        if (current !== state.job.from_commit) {
          await git('reset', '--hard', state.job.from_commit);
          if (state.last_check?.dependencies_changed) await hooks.install(root);
        }
        await log('failed', 'Khôi phục bản trước sau khi tiến trình cập nhật bị gián đoạn.');
        state.job.rolled_back = true;
        await finish('failed', 'Lượt cập nhật bị gián đoạn; mã nguồn đã được phục hồi.');
      });
    },
  };
  return api;
}
