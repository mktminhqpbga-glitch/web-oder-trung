import { randomUUID } from 'node:crypto';

export function postgresAccounts(client) {
  const one = async (sql, args) => (await client.query(sql, args)).rows[0];
  return {
    findAccount: (email) => one('SELECT * FROM users WHERE lower(email) = $1', [email]),
    createAccount: (name, email, hash) =>
      one(
        `INSERT INTO users (name,email,password_hash)
      VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING *`,
        [name, email, hash],
      ),
    setPassword: (id, hash) => one('UPDATE users SET password_hash=$2 WHERE id=$1 RETURNING id', [id, hash]),
    async sessionRevoked(session) {
      return Boolean(
        await one(
          `SELECT 1 FROM revoked_sessions WHERE cookie_session_id=$1 AND user_id=$2
        AND expires_at > clock_timestamp()`,
          [session.cookieSessionId, session.userId],
        ),
      );
    },
    async revokeSession(session) {
      await client.query('DELETE FROM revoked_sessions WHERE expires_at <= clock_timestamp()');
      await client.query(
        `INSERT INTO revoked_sessions (cookie_session_id,user_id,expires_at)
        VALUES ($1,$2,clock_timestamp()+interval '30 days') ON CONFLICT DO NOTHING`,
        [session.cookieSessionId, session.userId],
      );
    },
    async authAttempt(key) {
      await client.query("DELETE FROM auth_attempts WHERE started_at < clock_timestamp()-interval '1 day'");
      return Number(
        (
          await one(
            `WITH tick AS (SELECT clock_timestamp() AS ts)
        INSERT INTO auth_attempts (key_hash,started_at,attempts) SELECT $1,ts,1 FROM tick WHERE true
        ON CONFLICT (key_hash) DO UPDATE SET
        attempts=CASE WHEN auth_attempts.started_at <= (SELECT ts FROM tick)-interval '15 minutes' THEN 1 ELSE auth_attempts.attempts+1 END,
        started_at=CASE WHEN auth_attempts.started_at <= (SELECT ts FROM tick)-interval '15 minutes' THEN (SELECT ts FROM tick) ELSE auth_attempts.started_at END
        RETURNING attempts`,
            [key],
          )
        ).attempts,
      );
    },
    async claimGuestOrders(guest, account) {
      await client.query(
        `SELECT id FROM orders WHERE user_id IS NULL AND cookie_session_id=$1 ORDER BY id FOR UPDATE`,
        [guest.cookieSessionId],
      );
      await client.query('UPDATE orders SET user_id=$2 WHERE user_id IS NULL AND cookie_session_id=$1', [
        guest.cookieSessionId,
        account.userId,
      ]);
      await client.query(
        `INSERT INTO recipient_profiles (owner_key,user_id,customer_name,phone,shipping_address,zalo_phone)
        SELECT $2,$3,customer_name,phone,shipping_address,zalo_phone FROM recipient_profiles WHERE owner_key=$1
        ON CONFLICT DO NOTHING`,
        ['cookie:' + guest.cookieSessionId, 'user:' + account.userId, account.userId],
      );
      await client.query('DELETE FROM recipient_profiles WHERE owner_key=$1', [
        'cookie:' + guest.cookieSessionId,
      ]);
    },
  };
}

export function memoryAccounts({ accounts, wallets, revokedSessions, authAttempts, orders, recipients }) {
  return {
    findAccount: (email) => [...accounts.values()].find((row) => row.email.toLowerCase() === email),
    createAccount(name, email, hash) {
      if ([...accounts.values()].some((row) => row.email.toLowerCase() === email)) return undefined;
      const row = { id: randomUUID(), name, email, password_hash: hash, role: 'customer' };
      accounts.set(row.id, row);
      wallets.set(row.id, 0);
      return row;
    },
    setPassword(id, hash) {
      const row = accounts.get(id);
      if (row) accounts.set(id, { ...row, password_hash: hash });
      return row;
    },
    sessionRevoked: (session) =>
      (revokedSessions.get(session.cookieSessionId + ':' + session.userId) ?? 0) > Date.now(),
    revokeSession(session) {
      for (const [key, expiry] of revokedSessions) if (expiry <= Date.now()) revokedSessions.delete(key);
      revokedSessions.set(session.cookieSessionId + ':' + session.userId, Date.now() + 30 * 86400000);
    },
    authAttempt(key) {
      const now = Date.now();
      for (const [id, row] of authAttempts) if (row.started_at < now - 86400000) authAttempts.delete(id);
      const old = authAttempts.get(key);
      const row =
        old && old.started_at > now - 900000
          ? { ...old, attempts: old.attempts + 1 }
          : { started_at: now, attempts: 1 };
      authAttempts.set(key, row);
      return row.attempts;
    },
    claimGuestOrders(guest, account) {
      for (const [id, row] of orders)
        if (!row.user_id && row.cookie_session_id === guest.cookieSessionId)
          orders.set(id, { ...row, user_id: account.userId });
      const key = 'cookie:' + guest.cookieSessionId,
        target = 'user:' + account.userId;
      if (!recipients.has(target) && recipients.has(key)) recipients.set(target, recipients.get(key));
      recipients.delete(key);
    },
  };
}
