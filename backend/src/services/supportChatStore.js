import { randomUUID } from 'node:crypto';

export function chatOwner({ userId, cookieSessionId }) {
  return userId ? 'user:' + userId : 'cookie:' + cookieSessionId;
}

export function postgresChat(client) {
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  return {
    async lockChat() {
      // Serializes chat creation, account migration, expiry and replies in short transactions.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended('support-chat', 0))");
    },
    async purgeExpiredChats(now) {
      await client.query('DELETE FROM support_conversations WHERE expires_at <= $1', [now]);
    },
    findChatByOwner(owner) {
      return one('SELECT * FROM support_conversations WHERE owner_key = $1', [owner]);
    },
    findChatById(id) {
      return one('SELECT * FROM support_conversations WHERE id = $1', [id]);
    },
    createChat(session, now, expiresAt) {
      return one(
        `INSERT INTO support_conversations (owner_key, user_id, cookie_session_id, created_at, updated_at, expires_at)
         VALUES ($1, $2, $3, $4, $4, $5) RETURNING *`,
        [chatOwner(session), session.userId, session.userId ? null : session.cookieSessionId, now, expiresAt],
      );
    },
    async claimGuestChat(guest, account, currentAccount) {
      if (currentAccount) {
        await client.query('UPDATE support_messages SET conversation_id = $2 WHERE conversation_id = $1',
          [guest.id, currentAccount.id]);
        await client.query(
          'UPDATE support_conversations SET updated_at = GREATEST(updated_at, $2) WHERE id = $1',
          [currentAccount.id, guest.updated_at],
        );
        await client.query('DELETE FROM support_conversations WHERE id = $1', [guest.id]);
      } else {
        await client.query(
          `UPDATE support_conversations SET owner_key = $2, user_id = $3, cookie_session_id = NULL,
           expires_at = NULL WHERE id = $1`, [guest.id, chatOwner(account), account.userId],
        );
      }
    },
    async chatMessages(conversationId, before, limit) {
      return (await client.query(
        `SELECT * FROM support_messages WHERE conversation_id = $1
         AND ($2::bigint IS NULL OR sequence < $2) ORDER BY sequence DESC LIMIT $3`,
        [conversationId, before, limit],
      )).rows;
    },
    findChatMessage(id) {
      return one('SELECT * FROM support_messages WHERE id = $1', [id]);
    },
    async addChatMessage(data) {
      const row = await one(
        `INSERT INTO support_messages (id, conversation_id, sender_role, sender_user_id, body, created_at)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [data.id, data.conversation_id, data.sender_role, data.sender_user_id, data.body, data.created_at],
      );
      await client.query('UPDATE support_conversations SET updated_at = $2 WHERE id = $1',
        [data.conversation_id, data.created_at]);
      return row;
    },
    async listSupportChats(offset, limit) {
      return (await client.query(
        `SELECT c.*, u.name AS customer_name,
          (SELECT body FROM support_messages m WHERE m.conversation_id = c.id ORDER BY sequence DESC LIMIT 1) AS last_message
         FROM support_conversations c LEFT JOIN users u ON u.id = c.user_id
         ORDER BY c.updated_at DESC, c.id LIMIT $1 OFFSET $2`, [limit, offset],
      )).rows;
    },
  };
}

export function memoryChat({ chatConversations, chatMessages, chatMeta }) {
  return {
    lockChat() {
      // withCommerce serializes memory transactions.
    },
    purgeExpiredChats(now) {
      for (const row of chatConversations.values()) {
        if (row.expires_at && row.expires_at <= now) {
          chatConversations.delete(row.id);
          for (const message of chatMessages.values()) {
            if (message.conversation_id === row.id) chatMessages.delete(message.id);
          }
        }
      }
    },
    findChatByOwner: (owner) => [...chatConversations.values()].find((row) => row.owner_key === owner),
    findChatById: (id) => chatConversations.get(id),
    createChat(session, now, expiresAt) {
      const row = {
        id: randomUUID(), owner_key: chatOwner(session), user_id: session.userId,
        cookie_session_id: session.userId ? null : session.cookieSessionId,
        created_at: now, updated_at: now, expires_at: expiresAt,
      };
      chatConversations.set(row.id, row);
      return row;
    },
    claimGuestChat(guest, account, currentAccount) {
      if (currentAccount) {
        for (const message of chatMessages.values()) {
          if (message.conversation_id === guest.id) {
            chatMessages.set(message.id, { ...message, conversation_id: currentAccount.id });
          }
        }
        chatConversations.set(currentAccount.id, {
          ...currentAccount, updated_at: new Date(Math.max(currentAccount.updated_at, guest.updated_at)),
        });
        chatConversations.delete(guest.id);
      } else {
        chatConversations.set(guest.id, {
          ...guest, owner_key: chatOwner(account), user_id: account.userId, cookie_session_id: null, expires_at: null,
        });
      }
    },
    chatMessages(conversationId, before, limit) {
      return [...chatMessages.values()]
        .filter((row) => row.conversation_id === conversationId && (before === null || BigInt(row.sequence) < BigInt(before)))
        .sort((a, b) => Number(b.sequence) - Number(a.sequence)).slice(0, limit);
    },
    findChatMessage: (id) => chatMessages.get(id),
    addChatMessage(data) {
      const sequence = (chatMeta.get('sequence') ?? 0) + 1;
      chatMeta.set('sequence', sequence);
      const row = { ...data, sequence: String(sequence) };
      chatMessages.set(row.id, row);
      const chat = chatConversations.get(data.conversation_id);
      chatConversations.set(chat.id, { ...chat, updated_at: data.created_at });
      return row;
    },
    listSupportChats(offset, limit) {
      return [...chatConversations.values()]
        .sort((a, b) => b.updated_at - a.updated_at || a.id.localeCompare(b.id))
        .slice(offset, offset + limit)
        .map((row) => ({
          ...row, customer_name: null,
          last_message: [...chatMessages.values()].filter((message) => message.conversation_id === row.id)
            .sort((a, b) => Number(b.sequence) - Number(a.sequence))[0]?.body ?? null,
        }));
    },
  };
}

export async function mergeGuestChat(db, guestSession, accountSession) {
  await db.lockChat();
  await db.purgeExpiredChats(await db.now());
  const guest = await db.findChatByOwner(chatOwner(guestSession));
  if (!guest) return;
  const account = await db.findChatByOwner(chatOwner(accountSession));
  await db.claimGuestChat(guest, accountSession, account);
}
