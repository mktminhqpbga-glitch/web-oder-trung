import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { cp, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import pg from 'pg';
import { createSystemUpdater, runProgram } from '../src/services/systemUpdateEngine.js';
import { applyUpdateMigrations, postgresBackupEnvironment, validateUpdateMigration } from '../src/services/systemUpdateMigrations.js';
import { adminId, browser, linkProof, startApp } from './helpers/api.js';

async function fixture(t) {
  const folder = await mkdtemp(join(tmpdir(), 'mooz-update-test-'));
  const source = join(folder, 'source'), remote = join(folder, 'origin.git'), root = join(folder, 'installed');
  const git = async (cwd, ...args) => (await runProgram('git', ['-c', 'core.hooksPath=/dev/null', ...args], { cwd })).stdout.trim();
  await mkdir(source);
  await git(folder, 'init', '--bare', remote);
  await git(source, 'init', '-b', 'main');
  await git(source, 'config', 'user.name', 'MooZ fixture');
  await git(source, 'config', 'user.email', 'fixture@example.test');
  await mkdir(join(source, 'backend'));
  await writeFile(join(source, '.gitignore'), '.env\nnode_modules/\n');
  await writeFile(join(source, 'backend/version.txt'), 'v1');
  await writeFile(join(source, 'unchanged.txt'), 'keep this file');
  await writeFile(join(source, 'old.txt'), 'delete in new version');
  await git(source, 'add', '.');
  await git(source, 'commit', '-m', 'first release');
  await git(source, 'remote', 'add', 'origin', remote);
  await git(source, 'push', '-u', 'origin', 'main');
  // Only the initial installation clones. The updater below only fetches missing Git objects.
  await git(folder, 'clone', '--branch', 'main', remote, root);
  await writeFile(join(root, '.env'), 'PRIVATE_CONFIG=keep-me\n');
  const calls = [];
  let child, port;
  async function stop() {
    calls.push('stop');
    if (!child || child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit'); child.kill(); await exited;
    child = null;
  }
  async function start(commit) {
    calls.push('start:' + commit);
    child = spawn(process.execPath, ['--input-type=module', '-e', `
      import { createServer } from 'node:http';
      import { readFileSync } from 'node:fs';
      const version=readFileSync('backend/version.txt','utf8');
      const server=createServer((req,res)=>{
        res.writeHead(version==='bad' ? 503 : 200,{'Content-Type':'application/json'});
        res.end(JSON.stringify({commit:process.env.FIXTURE_COMMIT,version}));
      });
      server.listen(0,'127.0.0.1',()=>console.log(server.address().port));
    `], { cwd: root, env: { ...process.env, FIXTURE_COMMIT: commit }, stdio: ['ignore', 'pipe', 'inherit'] });
    port = Number((await once(child.stdout, 'data'))[0].toString().trim());
  }
  const hooks = {
    stop, start,
    async health(commit) {
      calls.push('health:' + commit);
      const response = await fetch('http://127.0.0.1:' + port, { signal: AbortSignal.timeout(2000) });
      assert.equal(response.status, 200);
      assert.equal((await response.json()).commit, commit);
    },
    async release() { calls.push('release'); },
    async backup(id, dir) {
      calls.push('backup');
      const copy = join(dir, id + '.env');
      await writeFile(copy, await readFile(join(root, '.env')), { mode: 0o600 });
      return id + '.env';
    },
    async install() { calls.push('install'); },
    async migrate() { calls.push('migrate'); return []; },
  };
  const updater = await createSystemUpdater({ root, stateDir: join(folder, 'state'), repository: remote, hooks });
  t.after(async () => { await stop(); await rm(folder, { recursive: true, force: true }); });
  const first = await git(root, 'rev-parse', 'HEAD');
  const publish = async (changes) => {
    for (const [path, content] of Object.entries(changes)) {
      const destination = join(source, path);
      if (content === null) await rm(destination);
      else { await mkdir(join(destination, '..'), { recursive: true }); await writeFile(destination, content); }
    }
    await git(source, 'add', '-A');
    await git(source, 'commit', '-m', 'new release');
    await git(source, 'push', 'origin', 'main');
    return git(source, 'rev-parse', 'HEAD');
  };
  return { folder, root, source, remote, updater, hooks, first, git, publish, calls };
}

test('incremental update applies add/edit/delete, restarts real HTTP process and keeps private/unchanged files', async (t) => {
  const f = await fixture(t);
  const initial = await f.updater.check();
  assert.equal(initial.has_update, false);
  assert.deepEqual(f.calls, []);
  const inode = (await stat(join(f.root, 'unchanged.txt'))).ino;
  const target = await f.publish({ 'backend/version.txt': 'v2', 'new.txt': 'new file', 'old.txt': null });
  const plan = await f.updater.check();
  assert.equal(plan.target_commit, target);
  assert.deepEqual(plan.files.map(row => row.status + ':' + row.path).sort(), ['M:backend/version.txt', 'A:new.txt', 'D:old.txt'].sort());
  const job = await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
  await assert.rejects(f.updater.queue({ current_commit: f.first, target_commit: target }, adminId), { status: 409 });
  await assert.rejects(f.updater.check(), { status: 409 });
  const result = await f.updater.apply(job.id);
  assert.equal(result.status, 'succeeded', JSON.stringify(result));
  assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), target);
  assert.equal(await readFile(join(f.root, 'backend/version.txt'), 'utf8'), 'v2');
  await assert.rejects(readFile(join(f.root, 'old.txt')), { code: 'ENOENT' });
  assert.equal(await readFile(join(f.root, '.env'), 'utf8'), 'PRIVATE_CONFIG=keep-me\n');
  assert.equal((await stat(join(f.root, 'unchanged.txt'))).ino, inode);
  assert.ok(!f.calls.includes('install'));
  assert.ok(f.calls.includes('backup') && f.calls.includes('migrate') && f.calls.includes('health:' + target));
  assert.equal((await f.updater.check()).has_update, false);
});

test('failed new application rolls back Git and dependencies, restores HTTP service and records history', async (t) => {
  const f = await fixture(t);
  const target = await f.publish({ 'backend/version.txt': 'bad', 'backend/package-lock.json': '{"lockfileVersion":3}' });
  await f.updater.check();
  const job = await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
  const result = await f.updater.apply(job.id);
  assert.equal(result.status, 'failed');
  assert.equal(result.rolled_back, true);
  assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), f.first);
  assert.equal(f.calls.filter(call => call === 'install').length, 2);
  assert.equal((await f.updater.status()).history[0].id, job.id);
  await f.hooks.health(f.first);
});

test('changed package lock runs real offline npm ci without lifecycle scripts', async (t) => {
  const f = await fixture(t);
  const manifest = { name: 'mooz-update-fixture', version: '1.0.0', private: true,
    scripts: { postinstall: 'node -e "require(\'node:fs\').writeFileSync(\'lifecycle-ran\',\'yes\')"' } };
  const lock = { name: manifest.name, version: manifest.version, lockfileVersion: 3, requires: true,
    packages: { '': { name: manifest.name, version: manifest.version, hasInstallScript: true } } };
  f.hooks.install = async (checkout) => {
    f.calls.push('install');
    await runProgram('npm', ['ci', '--offline', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'], {
      cwd: join(checkout, 'backend'), env: { npm_config_cache: join(f.folder, 'npm-cache') },
    });
  };
  const target = await f.publish({ 'backend/version.txt': 'v2',
    'backend/package.json': JSON.stringify(manifest), 'backend/package-lock.json': JSON.stringify(lock) });
  await f.updater.check();
  const job = await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
  const result = await f.updater.apply(job.id);
  assert.equal(result.status, 'succeeded', JSON.stringify(result));
  assert.equal(f.calls.filter(call => call === 'install').length, 1);
  await assert.rejects(readFile(join(f.root, 'backend/lifecycle-ran')), { code: 'ENOENT' });
});

test('backup, install and migration failures restore service; failed recovery stays visibly blocked', async (t) => {
  for (const phase of ['backup', 'install', 'migrate', 'recovery']) await t.test(phase, async (child) => {
    const f = await fixture(child);
    const target = await f.publish({ 'backend/version.txt': 'v2', 'backend/package-lock.json': '{"lockfileVersion":3}' });
    const name = phase === 'recovery' ? 'health' : phase;
    const original = f.hooks[name];
    let failed = false;
    f.hooks[name] = async (...args) => {
      if (!failed || phase === 'recovery') { failed = true; throw new Error('fixture failure'); }
      return original(...args);
    };
    await f.updater.check();
    const job = await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
    const result = await f.updater.apply(job.id);
    assert.equal(result.status, phase === 'recovery' ? 'rollback_failed' : 'failed');
    assert.equal(result.rolled_back, phase === 'recovery' ? undefined : true);
    assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), f.first);
    assert.equal(await readFile(join(f.root, '.env'), 'utf8'), 'PRIVATE_CONFIG=keep-me\n');
    if (phase !== 'recovery') await f.hooks.health(f.first);
  });
});

test('bad backend/inline JS and a newer remote commit stop updates before downtime or backup', async (t) => {
  for (const kind of ['syntax', 'inline', 'stale']) await t.test(kind, async (child) => {
    const f = await fixture(child);
    const target = await f.publish(kind === 'syntax' ? { 'backend/broken.js': 'export (' } :
      kind === 'inline' ? { 'backend/public/index.html': '<script>const broken = (;</script>' } : { 'backend/version.txt': 'v2' });
    await f.updater.check();
    const job = await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
    if (kind === 'stale') await f.publish({ 'backend/version.txt': 'v3' });
    assert.equal((await f.updater.apply(job.id)).status, 'failed');
    assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), f.first);
    assert.deepEqual(f.calls, []);
  });
});

test('dirty checkout, wrong origin, divergent history, symlinks and tracked secrets are rejected', async (t) => {
  for (const kind of ['dirty', 'origin', 'diverged', 'symlink', 'secret', 'schema', 'crawler']) await t.test(kind, async (child) => {
    const f = await fixture(child);
    if (kind === 'dirty') await writeFile(join(f.root, 'unchanged.txt'), 'local edit');
    if (kind === 'origin') await f.git(f.root, 'remote', 'set-url', 'origin', join(f.folder, 'wrong.git'));
    if (kind === 'diverged') {
      await f.git(f.root, 'config', 'user.name', 'local');
      await f.git(f.root, 'config', 'user.email', 'local@example.test');
      await writeFile(join(f.root, 'local.txt'), 'local commit');
      await f.git(f.root, 'add', '.'); await f.git(f.root, 'commit', '-m', 'diverged');
    }
    if (kind === 'symlink') {
      await symlink('/etc/passwd', join(f.source, 'linked'));
      await f.publish({ 'backend/version.txt': 'v2' });
    }
    if (kind === 'secret') {
      await writeFile(join(f.source, '.env'), 'SECRET=never-overwrite');
      await f.git(f.source, 'add', '-f', '.env');
      await f.publish({ 'backend/version.txt': 'v2' });
    }
    if (kind === 'schema') await f.publish({ 'database/schema.sql': 'CREATE TABLE changed (id int);' });
    if (kind === 'crawler') await f.publish({ 'crawler-tool/parser.py': '# separate Python service' });
    const before = await f.git(f.root, 'rev-parse', 'HEAD');
    await assert.rejects(f.updater.check(), { status: 409 });
    assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), before);
    assert.equal(await readFile(join(f.root, '.env'), 'utf8'), 'PRIVATE_CONFIG=keep-me\n');
    assert.deepEqual(f.calls, []);
  });
});

test('recovery restores the recorded previous commit after an interrupted update', async (t) => {
  const f = await fixture(t);
  const target = await f.publish({ 'backend/version.txt': 'v2' });
  await f.updater.check();
  await f.updater.queue({ current_commit: f.first, target_commit: target }, adminId);
  await f.git(f.root, 'reset', '--hard', target);
  await writeFile(join(f.folder, 'state/update.lock'), '99999999');
  await f.updater.recover();
  assert.equal(await f.git(f.root, 'rev-parse', 'HEAD'), f.first);
  assert.equal((await f.updater.status()).job.rolled_back, true);
  assert.equal((await f.updater.status()).job.status, 'failed');
});

test('migration validation rejects destructive SQL and backup credentials stay in environment', () => {
  validateUpdateMigration('CREATE TABLE IF NOT EXISTS safe_table (id int);');
  validateUpdateMigration('ALTER TABLE orders ADD COLUMN IF NOT EXISTS extra text;');
  for (const sql of ['DROP TABLE orders;', 'UPDATE users SET wallet_balance=0;', 'COMMIT;',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS required text NOT NULL;',
    'ALTER TABLE orders ADD COLUMN IF NOT EXISTS extra text, DISABLE TRIGGER ALL;']) assert.throws(() => validateUpdateMigration(sql));
  const env = postgresBackupEnvironment('postgresql://shop:p%40ss@localhost:5432/mooz?sslmode=require');
  assert.equal(env.PGPASSWORD, 'p@ss'); assert.equal(env.PGSSLMODE, 'require'); assert.equal(env.PGDATABASE, 'mooz');
});

test('system update API requires Admin and clearly reports the missing managed runtime', async (t) => {
  const { base } = await startApp(t, '');
  const guest = browser(base), admin = browser(base);
  await guest.get('/api/admin/system-update', 403);
  await guest.post('/api/admin/system-update/check', {}, 403);
  await guest.post('/api/admin/system-update/apply', {}, 403);
  await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
  const data = await admin.get('/api/admin/system-update');
  assert.equal(data.configured, false); assert.equal(data.managed, false);
  await admin.post('/api/admin/system-update/check', {}, 409);
  await admin.post('/api/admin/system-update/apply', {}, 409);
});

test('maintenance listener keeps authenticated Admin progress available and blocks shopping writes', async (t) => {
  // The real app fixture and temporary supervisor listener use the same stable session key.
  process.env.SESSION_COOKIE_SECRET = 'local-test-session-cookie';
  process.env.DATABASE_URL = '';
  const { createUpdateMaintenanceApp } = await import('../src/services/systemUpdateMaintenance.js');
  const { base } = await startApp(t, '');
  const admin = browser(base);
  await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
  const server = createUpdateMaintenanceApp(async () => ({ busy: true, job: { status: 'backing_up' } })).listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }));
  const endpoint = 'http://127.0.0.1:' + server.address().port;
  const controller = browser(endpoint, admin.cookie), stranger = browser(endpoint);
  assert.equal((await controller.get('/api/admin/system-update')).job.status, 'backing_up');
  await stranger.get('/api/admin/system-update', 403);
  await controller.post('/api/orders', { items: [] }, 503);
  await controller.post('/api/admin/system-update/apply', {}, 503);
});

test('PostgreSQL migrations run once, reject checksum edits and roll back the complete failing batch', {
  skip: !process.env.OPERATIONS_TEST_DATABASE_URL && 'Set OPERATIONS_TEST_DATABASE_URL',
}, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'mooz-migrations-'));
  t.after(() => rm(folder, { recursive: true, force: true }));
  await mkdir(join(folder, 'database/migrations'), { recursive: true });
  const name = '20261216_900_fixture.sql', table = 'fixture_update_' + Date.now();
  const first = join(folder, 'database/migrations', name);
  const db = new pg.Client({ connectionString: process.env.OPERATIONS_TEST_DATABASE_URL });
  await db.connect(); t.after(() => db.end());
  await writeFile(first, `CREATE TABLE IF NOT EXISTS ${table} (id int);`);
  assert.deepEqual(await applyUpdateMigrations(folder, process.env.OPERATIONS_TEST_DATABASE_URL), [name]);
  assert.deepEqual(await applyUpdateMigrations(folder, process.env.OPERATIONS_TEST_DATABASE_URL), []);
  await writeFile(first, `CREATE TABLE IF NOT EXISTS ${table} (id int, changed text);`);
  await assert.rejects(applyUpdateMigrations(folder, process.env.OPERATIONS_TEST_DATABASE_URL), /Checksum/);
  await writeFile(first, `CREATE TABLE IF NOT EXISTS ${table} (id int);`);
  const second = '20261216_901_fixture.sql';
  await writeFile(join(folder, 'database/migrations', second), `CREATE TABLE IF NOT EXISTS ${table}_rollback (id int);\nALTER TABLE missing_fixture_table ADD COLUMN IF NOT EXISTS extra text;`);
  await assert.rejects(applyUpdateMigrations(folder, process.env.OPERATIONS_TEST_DATABASE_URL));
  assert.equal((await db.query('SELECT to_regclass($1) AS name', [table + '_rollback'])).rows[0].name, null);
  assert.equal((await db.query('SELECT id FROM system_update_migrations WHERE id=$1', [second])).rowCount, 0);
  await db.query('DROP TABLE ' + table);
  await db.query('DELETE FROM system_update_migrations WHERE id=$1', [name]);
});

test('managed server exposes the real IPC control plane and refuses overwriting a dirty installation', {
  skip: !process.env.OPERATIONS_TEST_DATABASE_URL && 'Set OPERATIONS_TEST_DATABASE_URL', timeout: 30000,
}, async (t) => {
  const folder = await mkdtemp(join(tmpdir(), 'mooz-managed-'));
  const root = join(folder, 'repo');
  await mkdir(join(root, 'backend'), { recursive: true });
  for (const path of ['src', 'scripts', 'public', 'package.json']) {
    await cp(fileURLToPath(new URL('../' + path, import.meta.url)), join(root, 'backend', path), { recursive: true });
  }
  await writeFile(join(root, '.gitignore'), 'node_modules/\n.env\n');
  await symlink(fileURLToPath(new URL('../node_modules', import.meta.url)), join(root, 'backend/node_modules'));
  const git = (...args) => runProgram('git', args, { cwd: root });
  await git('init', '-b', 'main'); await git('config', 'user.name', 'fixture'); await git('config', 'user.email', 'fixture@example.test');
  await git('add', '.'); await git('commit', '-m', 'installed');
  await git('remote', 'add', 'origin', 'https://github.com/mktminhqpbga-glitch/web-oder-trung.git');
  await writeFile(join(root, 'local-edits.txt'), 'Keep this local change');
  const { base } = await startApp(t, process.env.OPERATIONS_TEST_DATABASE_URL, {
    entry: join(root, 'backend/scripts/serve-managed.js'),
    env: { MOOZ_UPDATE_ENABLED: 'true', MOOZ_UPDATE_STATE_DIR: join(folder, 'state'),
      SESSION_COOKIE_SECRET: 'managed-test-stable-session-secret-123456789' },
  });
  t.after(() => rm(folder, { recursive: true, force: true }));
  const admin = browser(base), guest = browser(base);
  await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
  await guest.get('/api/admin/system-update', 403);
  const data = await admin.get('/api/admin/system-update');
  assert.equal(data.enabled, true); assert.equal(data.managed, true); assert.equal(data.configured, true);
  await admin.post('/api/admin/system-update/check', { repository: 'https://example.com/evil' }, 400);
  await admin.post('/api/admin/system-update/apply', { current_commit: 'a'.repeat(40), target_commit: 'b'.repeat(40), command: 'rm -rf' }, 400);
  const result = await admin.post('/api/admin/system-update/check', {}, 409);
  assert.match(result.error, /cục bộ/);
  assert.equal((await fetch(base + '/health').then(response => response.json())).maintenance, false);
});
