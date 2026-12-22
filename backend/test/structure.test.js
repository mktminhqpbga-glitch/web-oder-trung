import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';

import { adminId, browser, linkProof, startApp } from './helpers/api.js';

test('importing the Express app does not listen, start cleanup or install shutdown handlers', () => {
  const script = `
    const before = ['SIGINT', 'SIGTERM'].map(signal => process.listenerCount(signal));
    const originalInterval = globalThis.setInterval;
    let intervals = 0;
    globalThis.setInterval = (...args) => { intervals += 1; return originalInterval(...args); };
    const { app, startServer } = await import('./src/app.js');
    if (typeof app !== 'function' || typeof startServer !== 'function') throw new Error('Missing app exports');
    if (intervals) throw new Error('Import started background cleanup');
    if (before.some((count, i) => count !== process.listenerCount(['SIGINT', 'SIGTERM'][i]))) {
      throw new Error('Import installed shutdown handlers');
    }
    console.log('IMPORT_OK');
  `;
  const result = spawnSync(process.execPath, ['--input-type=module', '-e', script], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: '', BACKEND_PORT: '4000' },
    encoding: 'utf8', timeout: 3000, killSignal: 'SIGKILL',
  });
  assert.equal(result.error, undefined, result.error?.message);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), 'IMPORT_OK');
});

test('single-file storefront endpoint templates reach backend routes with the expected HTTP methods', async (t) => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const basePath = html.match(/const API_BASE = (['"])([^'"]+)\1;/)?.[2];
  const source = html.match(/const endpoints = (\{[\s\S]*?\n\});/)?.[1];
  assert.ok(basePath && source, 'Keep API_BASE and endpoints centralized at the beginning of the script');
  const endpoints = runInNewContext('(' + source + ')', Object.create(null), { timeout: 100 });
  const methods = {
    confirmProduct: ['POST'],
    register: ['POST'], login: ['POST'], logout: ['POST'], link: ['POST'], custom: ['POST'],
    product: ['GET', 'PATCH'], cartItems: ['POST'], cartItem: ['PATCH', 'DELETE'],
    recipient: ['GET', 'PUT'], checkout: ['POST'], payments: ['POST'], paymentMethod: ['POST'],
    transfers: ['GET', 'POST'], transferReport: ['POST'], transferCancel: ['POST'],
    inspection: ['GET', 'POST'], activate: ['POST'], returns: ['GET', 'POST'],
    import: ['POST'], productConfig: ['GET', 'PUT'], adminInfo: ['GET', 'PUT'],
    categories: ['POST'], category: ['PATCH'], queue: ['POST'], process: ['POST'], retry: ['POST'],
    fulfillment: ['PATCH'], reconcile: ['POST'], confirmPayment: ['POST'], inspectionReview: ['PATCH'],
    reviewReturn: ['PATCH'], refund: ['POST'], paymentConfig: ['GET', 'PUT'], chatSend: ['POST'],
    supportMessages: ['GET', 'POST'], chargeDecision: ['POST'], charges: ['POST'], adminChargeDecision: ['POST'],
    updateCheck: ['POST'], updateApply: ['POST'],
    adminBanners:['GET','POST'], banner:['PATCH','DELETE'], bannerReorder:['POST'],
    bannerTopics:['GET','POST'], bannerRetry:['POST'], bannerApply:['POST'],
  };
  for (const name of Object.keys(methods)) assert.ok(Object.hasOwn(endpoints, name), name);
  const { base } = await startApp(t, '');
  const admin = browser(base), guest = browser(base);
  await admin.post('/api/session/link', linkProof((await admin.get('/api/session')).link_challenge, undefined, adminId));
  const id = '00000000-0000-4000-8000-000000000099';
  let checked = 0;
  for (const [name, template] of Object.entries(endpoints)) {
    assert.match(template, /^\/[a-z]/, name);
    const path = basePath + template.replaceAll(':id', id).replaceAll(':sub', id);
    assert.ok(!path.includes(':'), name + ' contains an unresolved route parameter');
    for (const method of methods[name] ?? ['GET']) {
      // Logout must not revoke the Admin cookie used to exercise protected route matching.
      const client = template.startsWith('/auth/') ? guest : admin;
      const { status, body } = await client.request(path, {
        method, ...(method === 'GET' ? {} : { data: {} }),
        status: [200, 201, 400, 401, 403, 404, 409, 422],
      });
      assert.notEqual(body.error, 'Không tìm thấy endpoint.', `${name}: ${method} ${path} is not mounted`);
      assert.notEqual(status, 403, `${name}: Admin authentication must not mask an unmounted route`);
      checked += 1;
    }
  }
  assert.equal((await admin.get('/api/session')).role, 'admin');
  for (const path of ['/api/admin/no-such-route', '/api/drafts/no-such-route']) {
    assert.equal((await admin.get(path, 404)).error, 'Không tìm thấy endpoint.');
  }
  t.diagnostic(`Verified ${checked} endpoint/method pairs from the only storefront HTML file.`);
});
