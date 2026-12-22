import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import { chatOwner } from './supportChatStore.js';
import { pagination } from './pagination.js';

export const guestChatLifetimeMs = 60 * 60 * 1000;
const pageSize = 50;

function publicConversation(row) {
  if (!row) return null;
  return {
    id: row.id, user_id: row.user_id, created_at: row.created_at, updated_at: row.updated_at, expires_at: row.expires_at,
  };
}

function publicMessage(row) {
  const { sender_user_id: _sender, ...message } = row;
  return message;
}

function beforeCursor(value) {
  if (value === undefined) return null;
  if (typeof value !== 'string' || !/^[1-9]\d{0,18}$/.test(value) || BigInt(value) > 9223372036854775807n) {
    throw new HttpError(400, 'Mốc phân trang tin nhắn không hợp lệ.');
  }
  return value;
}

function normalizedMessage(input) {
  if (typeof input?.body !== 'string' || !input.body.trim() ||
      input.body.length > 2000 || /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(input.body)) {
    throw new HttpError(400, 'Tin nhắn cần có nội dung và tối đa 2.000 ký tự.');
  }
  return {
    id: requireUuid(input.client_message_id, 'client_message_id'),
    body: input.body.trim(),
    conversationId: input.conversation_id == null ? null : requireUuid(input.conversation_id, 'conversation_id'),
  };
}

function withChat(session, admin, work) {
  return withCommerce(async (db) => {
    if (admin) await requireAdmin(db, session);
    else if (session.userId && !await db.getUser(session.userId)) {
      throw new HttpError(401, 'Tài khoản không còn khả dụng. Hãy liên kết lại phiên.');
    }
    await db.lockChat();
    const now = await db.now();
    await db.purgeExpiredChats(now);
    return work(db, now);
  });
}

async function messagePage(db, chat, session, now, before) {
  const rows = chat ? await db.chatMessages(chat.id, before, pageSize + 1) : [];
  const hasMore = rows.length > pageSize;
  const messages = rows.slice(0, pageSize).reverse().map(publicMessage);
  return {
    conversation: publicConversation(chat),
    user_id: session.userId,
    temporary: !session.userId,
    guest_lifetime_seconds: guestChatLifetimeMs / 1000,
    server_time: now,
    messages,
    has_more: hasMore,
  };
}

export function readCustomerChat(session, query) {
  const before = beforeCursor(query.before);
  return withChat(session, false, async (db, now) => {
    const chat = await db.findChatByOwner(chatOwner(session));
    return messagePage(db, chat, session, now, before);
  });
}

async function sendMessage(db, chat, session, input, role, now) {
  const existing = await db.findChatMessage(input.id);
  if (existing) {
    // Guest messages retain their original sender marker after an authenticated claim.
    const sameSender = existing.sender_user_id === session.userId ||
      (role === 'customer' && existing.sender_user_id === null && session.userId && chat?.user_id === session.userId);
    if (existing.conversation_id !== chat?.id || existing.sender_role !== role ||
        !sameSender || existing.body !== input.body) {
      throw new HttpError(409, 'Mã gửi tin đã được dùng cho tin nhắn khác.');
    }
    return { message: publicMessage(existing), replayed: true };
  }
  const message = await db.addChatMessage({
    id: input.id, conversation_id: chat.id, sender_role: role,
    sender_user_id: session.userId, body: input.body, created_at: now,
  });
  return { message: publicMessage(message), replayed: false };
}

export function sendCustomerMessage(session, body) {
  const input = normalizedMessage(body);
  return withChat(session, false, async (db, now) => {
    let chat = await db.findChatByOwner(chatOwner(session));
    const existing = await db.findChatMessage(input.id);
    // An accepted message can be replayed after migration; a new send from an old form cannot.
    if (!existing) {
      if (input.conversationId && input.conversationId !== chat?.id) {
        throw new HttpError(409, 'Hội thoại đã hết hạn hoặc phiên đã thay đổi. Hãy tải lại chat trước khi gửi.');
      }
      if (!chat) {
        chat = await db.createChat(session, now, session.userId ? null : new Date(now.getTime() + guestChatLifetimeMs));
      }
    }
    const sent = await sendMessage(db, chat, session, input, 'customer', now);
    return {
      ...await messagePage(db, await db.findChatById(chat.id), session, now, null),
      ...sent,
    };
  });
}

export function listSupportChats(session, query) {
  const offset = pagination(query.offset, 'offset', 0);
  return withChat(session, true, async (db, now) => {
    const rows = await db.listSupportChats(offset, pageSize + 1);
    return {
      conversations: rows.slice(0, pageSize).map((row) => ({
        ...publicConversation(row), customer_name: row.customer_name, last_message: row.last_message,
      })),
      has_more: rows.length > pageSize, server_time: now,
    };
  });
}

export function readSupportChat(session, conversationId, query) {
  const id = requireUuid(conversationId, 'conversation_id');
  const before = beforeCursor(query.before);
  return withChat(session, true, async (db, now) => {
    const chat = await db.findChatById(id);
    if (!chat) throw new HttpError(404, 'Hội thoại không còn khả dụng hoặc đã hết hạn.');
    return messagePage(db, chat, session, now, before);
  });
}

export function replySupportChat(session, conversationId, body) {
  const id = requireUuid(conversationId, 'conversation_id');
  const input = normalizedMessage(body);
  return withChat(session, true, async (db, now) => {
    const chat = await db.findChatById(id);
    if (!chat) throw new HttpError(404, 'Hội thoại không còn khả dụng hoặc đã hết hạn.');
    return {
      ...await sendMessage(db, chat, session, input, 'admin', now),
      conversation: publicConversation(await db.findChatById(id)), server_time: now,
    };
  });
}

export function purgeExpiredSupportChats() {
  return withCommerce(async (db) => {
    await db.lockChat();
    await db.purgeExpiredChats(await db.now());
  });
}

export function startSupportChatCleanup() {
  const cleanup = () => purgeExpiredSupportChats().catch((error) => {
    console.error('Không dọn được chat khách hết hạn.', error.code ?? error.name);
  });
  const timer = setInterval(cleanup, 60_000);
  timer.unref();
  void cleanup();
}
