import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';

test('production refuses missing database, unstable session key and insecure cookie configuration', () => {
  const run = (profile) =>
    spawnSync(process.execPath, ['--input-type=module', '-e', "import './src/config/env.js'"], {
      cwd: new URL('..', import.meta.url),
      encoding: 'utf8',
      env: {
        ...process.env,
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://local:fixture@127.0.0.1:5432/fixture',
        SESSION_COOKIE_SECRET: 'x'.repeat(40),
        SESSION_COOKIE_SECURE: 'true',
        ...profile,
      },
    });
  for (const profile of [
    { DATABASE_URL: '' },
    { SESSION_COOKIE_SECRET: 'short' },
    { SESSION_COOKIE_SECURE: 'false' },
  ]) {
    const result = run(profile);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /Production cần/);
  }
  assert.equal(run({}).status, 0);
});
