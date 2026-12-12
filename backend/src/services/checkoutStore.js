export const defaultPaymentConfig = {
  pay_later: true,
  bank_transfer: false,
  order_prefix: 'WD',
  order_format: '{prefix}-{seq}',
  order_padding: 6,
  bank_bin: '',
  bank_name: '',
  account_number: '',
  account_name: '',
  transfer_content_template: '{order_code}',
  customer_custom_link_enabled: true,
};

function profileKey({ userId, cookieSessionId }) {
  return userId ? `user:${userId}` : `cookie:${cookieSessionId}`;
}

export function postgresCheckout(client) {
  const one = async (sql, args) => (await client.query(sql, args)).rows[0];
  return {
    async now() {
      return (await one('SELECT clock_timestamp() AS time')).time;
    },
    async nextOrderNumber() {
      return (await one("SELECT nextval('order_code_seq') AS value")).value;
    },
    async getPaymentConfig(lock) {
      const sql = 'SELECT settings FROM payment_config WHERE singleton';
      const clause = lock === 'write' ? ' FOR UPDATE' : lock === 'read' ? ' FOR SHARE' : '';
      return (await one(sql + clause)).settings;
    },
    async savePaymentConfig(settings) {
      return (await one(
        'UPDATE payment_config SET settings = $1, updated_at = now() WHERE singleton RETURNING settings',
        [JSON.stringify(settings)],
      )).settings;
    },
    getRecipient(session) {
      return one(
        `SELECT customer_name, phone, shipping_address, zalo_phone FROM recipient_profiles
         WHERE owner_key = $1 OR owner_key = $2 ORDER BY (owner_key = $1) DESC LIMIT 1`,
        [profileKey(session), session.userId && session.cookieSessionId ? `cookie:${session.cookieSessionId}` : null],
      );
    },
    saveRecipient(session, data) {
      return one(
        `INSERT INTO recipient_profiles (
           owner_key, user_id, cookie_session_id, customer_name, phone, shipping_address, zalo_phone
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (owner_key) DO UPDATE SET customer_name = EXCLUDED.customer_name,
           phone = EXCLUDED.phone, shipping_address = EXCLUDED.shipping_address, zalo_phone = EXCLUDED.zalo_phone,
           updated_at = now()
         RETURNING customer_name, phone, shipping_address, zalo_phone`,
        [profileKey(session), session.userId, session.userId ? null : session.cookieSessionId,
          data.customer_name, data.phone, data.shipping_address, data.zalo_phone],
      );
    },
    snapshotRecipient(id, data) {
      return one(
        `UPDATE orders SET customer_name = $2, phone = $3, shipping_address = $4, zalo_phone = $5
         WHERE id = $1 RETURNING *`,
        [id, data.customer_name, data.phone, data.shipping_address, data.zalo_phone],
      );
    },
    setOrderPaymentMethod(id, method) {
      return one('UPDATE orders SET payment_method_selected = $2 WHERE id = $1 RETURNING *', [id, method]);
    },
    async setOrderTransferStatus(id, status) {
      await client.query('UPDATE orders SET transfer_status = $2 WHERE id = $1', [id, status]);
    },
    async listIntents(id) {
      return (await client.query(
        'SELECT * FROM transfer_intents WHERE order_id = $1 ORDER BY created_at DESC, id DESC', [id],
      )).rows;
    },
    activeIntent(id) {
      return one(
        "SELECT * FROM transfer_intents WHERE order_id = $1 AND status IN ('awaiting_transfer', 'pending_verification')",
        [id],
      );
    },
    getIntent(orderId, id) {
      return one('SELECT * FROM transfer_intents WHERE order_id = $1 AND id = $2', [orderId, id]);
    },
    createIntent(data) {
      return one(
        `INSERT INTO transfer_intents (
           order_id, order_code, amount_vnd, transfer_content, qr_payload, bank_info, created_at, expires_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [data.order_id, data.order_code, data.amount_vnd, data.transfer_content, data.qr_payload,
          JSON.stringify(data.bank_info), data.created_at, data.expires_at],
      );
    },
    setIntentStatus(id, status, { reportedAt = null, paymentId = null } = {}) {
      return one(
        `UPDATE transfer_intents SET status = $2, reported_at = COALESCE($3, reported_at), payment_id = $4
         WHERE id = $1 RETURNING *`,
        [id, status, reportedAt, paymentId],
      );
    },
  };
}

export function memoryCheckout({ checkoutMeta, recipients, intents, orders }) {
  function updateOrder(id, data) {
    const row = { ...orders.get(id), ...data };
    orders.set(id, row);
    return row;
  }
  return {
    now: () => new Date(),
    nextOrderNumber() {
      const number = (checkoutMeta.get('sequence') ?? 0n) + 1n;
      checkoutMeta.set('sequence', number);
      return String(number);
    },
    getPaymentConfig: () => checkoutMeta.get('settings') ?? defaultPaymentConfig,
    savePaymentConfig(settings) {
      checkoutMeta.set('settings', settings);
      return settings;
    },
    getRecipient(session) {
      return recipients.get(profileKey(session)) ??
        (session.userId && session.cookieSessionId ? recipients.get(`cookie:${session.cookieSessionId}`) : undefined);
    },
    saveRecipient(session, data) {
      recipients.set(profileKey(session), data);
      return data;
    },
    snapshotRecipient: (id, data) => updateOrder(id, data),
    setOrderPaymentMethod: (id, method) => updateOrder(id, { payment_method_selected: method }),
    setOrderTransferStatus: (id, status) => updateOrder(id, { transfer_status: status }),
    listIntents: (id) => [...intents.values()].filter((intent) => intent.order_id === id)
      .sort((a, b) => b.created_at - a.created_at || b.id.localeCompare(a.id)),
    activeIntent: (id) => [...intents.values()].find((intent) =>
      intent.order_id === id && ['awaiting_transfer', 'pending_verification'].includes(intent.status)),
    getIntent(orderId, id) {
      const row = intents.get(id);
      return row?.order_id === orderId ? row : undefined;
    },
    createIntent(data) {
      const row = {
        ...data, id: crypto.randomUUID(), status: 'awaiting_transfer', reported_at: null, payment_id: null,
      };
      intents.set(row.id, row);
      return row;
    },
    setIntentStatus(id, status, { reportedAt, paymentId = null } = {}) {
      const previous = intents.get(id);
      const row = { ...previous, status, reported_at: reportedAt ?? previous.reported_at, payment_id: paymentId };
      intents.set(id, row);
      return row;
    },
  };
}
