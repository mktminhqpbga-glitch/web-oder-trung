import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';
import { test } from 'node:test';

import pg from 'pg';

const appPath = fileURLToPath(new URL('../src/app.js', import.meta.url));
const adminId = '00000000-0000-4000-8000-000000000002';
const accountId = '00000000-0000-4000-8000-000000000001';
const linkSecret = 'chat-link-fixture';
const databaseUrl = process.env.SUPPORT_CHAT_TEST_DATABASE_URL;

async function startApp(t, database) {
  const socket = createServer();
  socket.listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise((resolve) => socket.close(resolve));
  const child = spawn(process.execPath, [appPath], {
    env: {
      ...process.env, DATABASE_URL: database, BACKEND_PORT: String(port),
      ACCOUNT_LINK_SECRET: linkSecret, SESSION_COOKIE_SECRET: 'chat-session-fixture', SESSION_COOKIE_SECURE: 'false',
    }, stdio: 'inherit',
  });
  t.after(async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    const exited = once(child, 'exit');
    child.kill();
    await exited;
  });
  const base = 'http://127.0.0.1:' + port;
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const response = await fetch(base + '/health').catch(() => null);
    if (response?.ok) return base;
    if (child.exitCode !== null) break;
    await delay(100);
  }
  assert.fail('Chat test backend did not start.');
}

function client(base) {
  let cookie;
  const cookies = [];
  async function request(path, expected = 200, data) {
    const response = await fetch(base + path, {
      method: data === undefined ? 'GET' : 'POST',
      headers: { ...(cookie && { Cookie: cookie }), ...(data !== undefined && { 'Content-Type': 'application/json' }) },
      body: data === undefined ? undefined : JSON.stringify(data), signal: AbortSignal.timeout(10000),
    });
    for (const value of response.headers.getSetCookie()) {
      cookie = value.split(';', 1)[0];
      cookies.push(value);
    }
    const body = await response.json();
    assert.ok([expected].flat().includes(response.status), response.status + ' ' + JSON.stringify(body));
    return body;
  }
  return { request, cookies };
}

async function link(browser, userId) {
  const session = await browser.request('/api/session');
  const expiry = Math.floor(Date.now() / 1000) + 120;
  const mac = createHmac('sha256', linkSecret)
    .update(`account-link:${userId}.${expiry}.${session.link_challenge}`).digest('hex');
  await browser.request('/api/session/link', 200, { user_id: userId, token: expiry + '.' + mac });
}

for (const [mode, database] of [['memory', ''], ['PostgreSQL', databaseUrl]]) {
  test(`support chat sends, replies, isolation, pagination and account migration (${mode})`, {
    skip: database === undefined ? 'Set SUPPORT_CHAT_TEST_DATABASE_URL to a seeded test database' : false,
    timeout: 30000,
  }, async (t) => {
    const base = await startApp(t, database);
    const guest = client(base);
    const other = client(base);
    const admin = client(base);
    const account = client(base);
    const initial = await guest.request('/api/chat');
    assert.equal(initial.conversation, null);
    assert.equal(initial.temporary, true);
    assert.equal(initial.guest_lifetime_seconds, 3600);
    assert.match(guest.cookies[0], /Max-Age=2592000;.*HttpOnly; SameSite=Lax/);
    const sent = { client_message_id: randomUUID(), body: 'Tôi cần hỗ trợ đơn hàng' };
    const submitted = await Promise.all([
      guest.request('/api/chat/messages', [200, 201], sent),
      guest.request('/api/chat/messages', [200, 201], sent),
    ]);
    const first = submitted.find((result) => !result.replayed);
    const replay = submitted.find((result) => result.replayed);
    assert.ok(first && replay);
    assert.equal(first.conversation.id, replay.conversation.id);
    assert.equal(replay.replayed, true);
    assert.equal(first.messages.length, 1);
    assert.equal(Date.parse(first.conversation.expires_at) - Date.parse(first.conversation.created_at), 3600000);
    assert.equal((await other.request('/api/chat')).messages.length, 0);
    await other.request('/api/chat/messages', 409, {
      ...sent, client_message_id: randomUUID(), conversation_id: first.conversation.id,
    });
    await guest.request('/api/chat/messages', 409, { ...sent, body: 'Đổi nội dung cùng mã gửi' });
    await guest.request('/api/chat/messages', 400, { client_message_id: randomUUID(), body: '   ' });
    await guest.request('/api/chat/messages', 400, { client_message_id: randomUUID(), body: 'x'.repeat(2001) });
    await guest.request('/api/admin/chats', 403);
    await link(admin, adminId);
    const prefix = '/api/admin/chats/' + first.conversation.id + '/messages';
    const chats = await admin.request('/api/admin/chats');
    assert.ok(chats.conversations.some((row) => row.id === first.conversation.id && row.user_id === null));
    const reply = { client_message_id: randomUUID(), body: 'Shop đã nhận câu hỏi của bạn.' };
    await other.request(prefix, 403);
    const received = await admin.request(prefix, 201, reply);
    assert.equal(received.message.sender_role, 'admin');
    assert.equal((await admin.request(prefix, 200, reply)).replayed, true);
    assert.equal((await guest.request('/api/chat')).messages.at(-1).body, reply.body);

    await link(account, accountId);
    const permanent = await account.request('/api/chat/messages', 201, {
      client_message_id: randomUUID(), body: 'Tin tài khoản đã có sẵn',
    });
    assert.equal(permanent.conversation.expires_at, null);
    await link(guest, accountId);
    const claimed = await guest.request('/api/chat');
    assert.equal(claimed.temporary, false);
    assert.equal(claimed.conversation.expires_at, null);
    assert.equal(claimed.conversation.id, permanent.conversation.id);
    assert.ok(claimed.messages.some((message) => message.id === sent.client_message_id));
    assert.ok(claimed.messages.some((message) => message.id === reply.client_message_id));
    assert.ok((await account.request('/api/chat')).messages.some((message) => message.body === sent.body));
    // Retrying an accepted guest send after the transaction merged its conversation is read-only.
    const migratedReplay = await guest.request('/api/chat/messages', 200, {
      ...sent, conversation_id: first.conversation.id,
    });
    assert.equal(migratedReplay.replayed, true);
    assert.equal(migratedReplay.message.id, sent.client_message_id);
    assert.equal(migratedReplay.conversation.id, permanent.conversation.id);
    assert.equal(migratedReplay.messages.length, claimed.messages.length);
    await guest.request('/api/chat/messages', 409, { ...sent, body: 'Nội dung đã đổi sau khi gộp' });
    await guest.request('/api/chat/messages', 409, {
      client_message_id: randomUUID(), conversation_id: first.conversation.id, body: 'Tin mới từ form cũ',
    });
    await other.request('/api/chat/messages', 409, sent);
    await admin.request(prefix, 404);
    for (let number = 0; number < 52; number += 1) {
      await account.request('/api/chat/messages', 201, {
        client_message_id: randomUUID(), conversation_id: claimed.conversation.id, body: 'Tin phân trang ' + number,
      });
    }
    const latest = await account.request('/api/chat');
    assert.equal(latest.messages.length, 50);
    assert.equal(latest.has_more, true);
    const older = await account.request('/api/chat?before=' + latest.messages[0].sequence);
    assert.ok(older.messages.length >= 5);
    assert.equal(older.has_more, false);
    assert.ok(older.messages.every((row) => BigInt(row.sequence) < BigInt(latest.messages[0].sequence)));

    if (database) {
      const db = new pg.Client({ connectionString: database });
      await db.connect();
      t.after(() => db.end());
      const temporary = client(base);
      const expiring = await temporary.request('/api/chat/messages', 201, {
        client_message_id: randomUUID(), body: 'Tin hết hạn của khách',
      });
      const expires = '/api/admin/chats/' + expiring.conversation.id + '/messages';
      await db.query(
        `WITH fixture AS (SELECT clock_timestamp() AS ts)
         UPDATE support_conversations SET created_at = fixture.ts - interval '2 hours',
           expires_at = fixture.ts - interval '1 hour' FROM fixture WHERE id = $1`,
        [expiring.conversation.id],
      );
      await temporary.request('/api/chat/messages', 409, {
        client_message_id: randomUUID(), conversation_id: expiring.conversation.id, body: 'Gửi từ form cũ',
      });
      await admin.request(expires, 404);
      const expired = await temporary.request('/api/chat');
      assert.equal(expired.conversation, null);
      const { rows: [counts] } = await db.query(
        `SELECT (SELECT count(*) FROM support_conversations WHERE id = $1) AS chats,
                (SELECT count(*) FROM support_messages WHERE conversation_id = $1) AS messages`,
        [expiring.conversation.id],
      );
      assert.deepEqual(counts, { chats: '0', messages: '0' });
      const fresh = await temporary.request('/api/chat/messages', 201, {
        client_message_id: randomUUID(), body: 'Bắt đầu lại sau một giờ',
      });
      assert.notEqual(fresh.conversation.id, expiring.conversation.id);
      await db.query('UPDATE support_conversations SET created_at = now() - interval \'2 days\' WHERE id = $1',
        [claimed.conversation.id]);
      assert.equal((await account.request('/api/chat')).conversation.id, claimed.conversation.id);
    }
  });
}

test('guest chat expires at exactly one hour and linked history survives', async (t) => {
  const previous = process.env.DATABASE_URL;
  process.env.DATABASE_URL = '';
  t.after(() => {
    if (previous === undefined) delete process.env.DATABASE_URL;
    else process.env.DATABASE_URL = previous;
  });
  const { readCustomerChat, sendCustomerMessage, purgeExpiredSupportChats } = await import('../src/services/supportChatService.js');
  const { mergeCart } = await import('../src/services/cartService.js');
  const { withCommerce } = await import('../src/services/commerceStore.js');
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-01-01T00:00:00Z') });
  const session = { userId: null, cookieSessionId: 'chat-expiry-memory-fixture' };
  const first = await sendCustomerMessage(session, { client_message_id: randomUUID(), body: 'Trước hạn' });
  t.mock.timers.tick(3599000);
  const another = await sendCustomerMessage(session, {
    client_message_id: randomUUID(), conversation_id: first.conversation.id, body: 'Không gia hạn khi gửi thêm',
  });
  assert.equal(another.conversation.expires_at.getTime(), first.conversation.expires_at.getTime());
  assert.equal((await readCustomerChat(session, {})).messages.length, 2);
  t.mock.timers.tick(1000);
  const expired = await readCustomerChat(session, {});
  assert.equal(expired.conversation, null);
  assert.equal(expired.messages.length, 0);
  const gone = await withCommerce((db) => db.findChatMessage(first.message.id));
  assert.equal(gone, undefined);
  const second = await sendCustomerMessage(session, { client_message_id: randomUUID(), body: 'Hội thoại mới' });
  assert.notEqual(second.conversation.id, first.conversation.id);
  await mergeCart(session, accountId);
  const accountSession = { ...session, userId: accountId };
  t.mock.timers.tick(2 * 3600000);
  await purgeExpiredSupportChats();
  const account = await readCustomerChat(accountSession, {});
  assert.equal(account.conversation.expires_at, null);
  assert.equal(account.messages[0].body, 'Hội thoại mới');
  assert.equal((await readCustomerChat(session, {})).messages.length, 0);
});
