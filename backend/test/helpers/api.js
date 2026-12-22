import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

export const accountId = '00000000-0000-4000-8000-000000000001';
export const adminId = '00000000-0000-4000-8000-000000000002';
const linkSecret = 'local-test-account-link';
export const confirmationSecret = 'local-test-payment-confirmation';
const app = fileURLToPath(new URL('../../src/app.js', import.meta.url));

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return server.address().port;
}

export function browser(base, startingCookie) {
  let cookie = startingCookie;
  return {
    get cookie() { return cookie; },
    async request(path, { status = 200, method = 'GET', data, confirmation } = {}) {
      const headers = {};
      if (cookie) headers.Cookie = cookie;
      if (confirmation) headers['X-Payment-Confirmation'] = confirmation;
      if (data !== undefined) headers['Content-Type'] = 'application/json';
      const response = await fetch(base + path, {
        method, headers, body: data === undefined ? undefined : JSON.stringify(data),
        signal: AbortSignal.timeout(10000),
      });
      for (const setCookie of response.headers.getSetCookie()) {
        assert.match(setCookie, /HttpOnly; SameSite=Lax/);
        cookie = setCookie.split(';', 1)[0];
      }
      const body = await response.json();
      assert.ok([status].flat().includes(response.status),
        `${method} ${path}: ${response.status} ${JSON.stringify(body)}`);
      return { status: response.status, body };
    },
    async get(path, status) {
      return (await this.request(path, { status })).body;
    },
    async post(path, data, status, confirmation) {
      return (await this.request(path, { method: 'POST', data, status, confirmation })).body;
    },
    async put(path, data, status) {
      return (await this.request(path, { method: 'PUT', data, status })).body;
    },
    async patch(path, data, status) {
      return (await this.request(path, { method: 'PATCH', data, status })).body;
    },
  };
}

export function linkProof(challenge, expiry = Math.floor(Date.now() / 1000) + 120, userId = accountId) {
  const mac = createHmac('sha256', linkSecret)
    .update(`account-link:${userId}.${expiry}.${challenge}`).digest('hex');
  return { user_id: userId, token: `${expiry}.${mac}` };
}

export async function startApp(t, databaseUrl) {
  const previewStarted = Promise.withResolvers();
  const releasePreview = Promise.withResolvers();
  const crawler = createServer(async (req, res) => {
    let input = '';
    for await (const chunk of req) input += chunk;
    const request = JSON.parse(input);
    if (request.url?.endsWith('-crawler-failure')) {
      res.writeHead(503, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ error: 'fixture unavailable' }));
      return;
    }
    res.writeHead(200, { 'content-type': 'application/json' });
    if (req.url === '/chat') {
      const content = request.messages[1].content;
      const response = Array.isArray(content)
        ? { readable: !content[0].image_url.url.includes('unreadable'), text: '测试文字' }
        : JSON.parse(content);
      if (request.messages[0].content.includes('Thêm trường translation')) response.translation = 'Chữ mẫu';
      if (request.messages[0].content.includes('Viết mô tả ngắn')) response.description = 'Mô tả mẫu';
      if (response.title === '自动发布测试') response.title = 'Bản dịch tự động';
      res.end(JSON.stringify({ choices: [{ message: { content: JSON.stringify(response) } }] }));
      return;
    }
    const { url, category } = request;
    if (url.endsWith('-toggle-race')) {
      previewStarted.resolve();
      await releasePreview.promise;
    }
    res.end(JSON.stringify({
      source_url: url, platform: new URL(url).hostname === 'detail.1688.com' ? '1688' : 'taobao', category, title_cn: '帆布购物袋', title_vi: 'Túi mẫu',
      price_cny: 29.9, skus: [], images: ['https://img.alicdn.com/test.jpg', 'https://example.com/other.jpg',
        ...(url.endsWith('-unreadable-image') ? ['https://cbu01.alicdn.com/unreadable.jpg'] : [])], fallback_used: !url.includes('detail.1688.com') || url.endsWith('blocked.html'),
      blocked_or_unfetchable: false, fallback_reason: 'crawler_not_configured',
    }));
  });
  const crawlerPort = await listen(crawler);
  t.after(() => {
    releasePreview.resolve();
    crawler.closeAllConnections();
    return new Promise((resolve) => crawler.close(resolve));
  });

  const placeholder = createServer();
  const port = await listen(placeholder);
  await new Promise((resolve) => placeholder.close(resolve));
  const profile = {
    DATABASE_URL: databaseUrl,
    BACKEND_PORT: String(port),
    CRAWLER_URL: `http://127.0.0.1:${crawlerPort}`,
    AI_API_URL: `http://127.0.0.1:${crawlerPort}/chat`,
    AI_API_KEY: 'local-fixture-ai',
    AI_MODEL: 'fixture',
    EXCHANGE_RATE_CNY_VND: '3500',
    SERVICE_FEE_PERCENT: '5',
    SESSION_COOKIE_SECRET: 'local-test-session-cookie',
    SESSION_COOKIE_SECURE: 'false',
    SHOP_PUBLIC_ORIGIN: '',
    ACCOUNT_LINK_SECRET: linkSecret,
    PAYMENT_CONFIRMATION_SECRET: confirmationSecret,
  };
  const child = spawn(process.execPath, [app], { env: { ...process.env, ...profile }, stdio: 'inherit' });
  t.after(async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  });

  const base = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await fetch(base + '/health', { signal: AbortSignal.timeout(1000) }).catch(() => null);
    if (response?.ok) {
      assert.equal((await response.json()).database, databaseUrl ? 'connected' : 'memory');
      return { base, previewStarted: previewStarted.promise, releasePreview: releasePreview.resolve };
    }
    if (child.exitCode !== null) break;
    await delay(100);
  }
  assert.fail('Backend did not start or database was unavailable');
}
