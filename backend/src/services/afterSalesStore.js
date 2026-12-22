import { randomUUID } from 'node:crypto';

export function postgresAfterSales(client) {
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  const many = async (sql, params) => (await client.query(sql, params)).rows;
  return {
    findOrderByQr(token, session) {
      return one(
        `SELECT * FROM orders WHERE qr_check_token = $1
         AND (user_id = $2 OR (user_id IS NULL AND cookie_session_id = $3)) FOR UPDATE`,
        [token, session.userId, session.cookieSessionId],
      );
    },
    getOrderItems(id) {
      return many(`SELECT i.id, i.product_id, i.sku_name, i.quantity, i.unit_price_cny, i.note, i.source_type,
        COALESCE(i.product_title,p.title_vi,p.title_cn) AS product_title, COALESCE(i.source_url,p.source_url) AS source_url
        FROM order_items i JOIN products p ON p.id=i.product_id WHERE i.order_id = $1 ORDER BY i.id`, [id]);
    },
    setFulfillment(id, status, deliveredAt) {
      return one(
        'UPDATE orders SET status = $2, delivered_at = COALESCE(delivered_at, $3) WHERE id = $1 RETURNING *',
        [id, status, deliveredAt],
      );
    },
    startWarranty(id, started, expires) {
      return one(
        `UPDATE orders SET warranty_started_at = $2, warranty_expires_at = $3, warranty_status = 'active'
         WHERE id = $1 AND warranty_started_at IS NULL RETURNING *`,
        [id, started, expires],
      );
    },
    expireWarranty(id) {
      return one("UPDATE orders SET warranty_status = 'expired' WHERE id = $1 RETURNING *", [id]);
    },
    addInspection(data) {
      return one(
        `INSERT INTO order_inspection_reports (
           order_id, cookie_session_id, user_id, checklist_items_json, has_issue
         ) VALUES ($1, $2, $3, $4, $5) RETURNING *`,
        [data.order_id, data.cookie_session_id, data.user_id, JSON.stringify(data.checklist_items_json), data.has_issue],
      );
    },
    listInspections(orderId) {
      return many(
        `SELECT r.*, o.order_code FROM order_inspection_reports r JOIN orders o ON o.id = r.order_id
         WHERE ($1::uuid IS NULL OR r.order_id = $1)
         ORDER BY r.submitted_at DESC, r.id DESC`, [orderId],
      );
    },
    getInspection(orderId, id) {
      return one('SELECT * FROM order_inspection_reports WHERE order_id = $1 AND id = $2', [orderId, id]);
    },
    reviewInspection(id, note) {
      return one(
        `UPDATE order_inspection_reports SET admin_reviewed_at = COALESCE(admin_reviewed_at, clock_timestamp()),
         admin_note = $2 WHERE id = $1 RETURNING *`, [id, note],
      );
    },
    listReturns(orderId) {
      return many(
        `SELECT r.*, o.order_code, f.id AS refund_id FROM return_requests r
         JOIN orders o ON o.id = r.order_id LEFT JOIN refunds f ON f.return_request_id = r.id
         WHERE ($1::uuid IS NULL OR r.order_id = $1)
         ORDER BY r.created_at DESC, r.id DESC`, [orderId],
      );
    },
    getReturn(orderId, id) {
      return one('SELECT * FROM return_requests WHERE order_id = $1 AND id = $2', [orderId, id]);
    },
    addReturn(data) {
      return one(
        `INSERT INTO return_requests (
           order_id, order_item_id, cookie_session_id, user_id, quantity, reason, inspection_report_id, inspection_item_index
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *`,
        [data.order_id, data.order_item_id, data.cookie_session_id, data.user_id, data.quantity, data.reason,
          data.inspection_report_id, data.inspection_item_index],
      );
    },
    setReturnStatus(id, status, note) {
      return one(
        `UPDATE return_requests SET status = $2, admin_note = COALESCE($3, admin_note), updated_at = clock_timestamp()
         WHERE id = $1 RETURNING *`, [id, status, note],
      );
    },
    getPaymentById(orderId, id) {
      return one('SELECT * FROM payments WHERE order_id = $1 AND id = $2', [orderId, id]);
    },
    listOrderPayments(id) {
      return many('SELECT * FROM payments WHERE order_id = $1 ORDER BY created_at, id', [id]);
    },
    listOrderRefunds(id) {
      return many(
        `SELECT f.*, r.inspection_report_id, r.inspection_item_index FROM refunds f
         JOIN return_requests r ON r.id = f.return_request_id
         WHERE f.order_id = $1 ORDER BY f.refunded_at, f.id`, [id],
      );
    },
    addRefund(data) {
      return one(
        `INSERT INTO refunds (return_request_id, order_id, payment_id, amount_vnd, method, reference_code, admin_user_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7) ON CONFLICT (reference_code) DO NOTHING RETURNING *`,
        [data.return_request_id, data.order_id, data.payment_id, data.amount_vnd, data.method,
          data.reference_code, data.admin_user_id],
      );
    },
    setOrderRefunded(id, amount) {
      return one(
        `UPDATE orders SET refunded_amount_vnd = $2,
           payment_status = CASE WHEN $2 = paid_amount_vnd THEN 'refunded' ELSE payment_status END
         WHERE id = $1 RETURNING *`, [id, amount],
      );
    },
    creditWallet(id, amount) {
      return one(
        `UPDATE users SET wallet_balance = wallet_balance + $2
         WHERE id = $1 AND wallet_balance + $2 <= 999999999999999 RETURNING wallet_balance`, [id, amount],
      );
    },
  };
}

export function memoryAfterSales({ orders, inspections, returns, refunds, payments, wallets }) {
  function save(map, id, fields) {
    const row = { ...map.get(id), ...fields };
    map.set(id, row);
    return row;
  }
  function create(map, fields) {
    const id = randomUUID();
    return save(map, id, { id, ...fields });
  }
  function byOrder(map, id) {
    return [...map.values()].filter((row) => id == null || row.order_id === id);
  }
  function scoped(map, orderId, id) {
    const row = map.get(id);
    return row?.order_id === orderId ? row : undefined;
  }
  return {
    findOrderByQr(token, { userId, cookieSessionId }) {
      return [...orders.values()].find((order) => order.qr_check_token === token &&
        (order.user_id ? order.user_id === userId : order.cookie_session_id === cookieSessionId));
    },
    getOrderItems: (id) => orders.get(id)?.items ?? [],
    setFulfillment: (id, status, deliveredAt) => save(orders, id, {
      status, delivered_at: orders.get(id).delivered_at ?? deliveredAt,
    }),
    startWarranty: (id, started, expires) => save(orders, id, {
      warranty_status: 'active', warranty_started_at: started, warranty_expires_at: expires,
    }),
    expireWarranty: (id) => save(orders, id, { warranty_status: 'expired' }),
    addInspection: (data) => create(inspections, {
      ...data, submitted_at: new Date(), admin_reviewed_at: null, admin_note: null,
    }),
    listInspections: (id) => byOrder(inspections, id).reverse().map((row) => ({
      ...row, order_code: orders.get(row.order_id).order_code,
    })),
    getInspection: (orderId, id) => scoped(inspections, orderId, id),
    reviewInspection(id, note) {
      const row = inspections.get(id);
      return row && save(inspections, id, { admin_note: note, admin_reviewed_at: row.admin_reviewed_at ?? new Date() });
    },
    listReturns: (id) => byOrder(returns, id).reverse().map((row) => ({
      ...row, order_code: orders.get(row.order_id).order_code,
      refund_id: byOrder(refunds, row.order_id).find((refund) => refund.return_request_id === row.id)?.id ?? null,
    })),
    getReturn: (orderId, id) => scoped(returns, orderId, id),
    addReturn(data) {
      const now = new Date();
      return create(returns, { ...data, status: 'requested', admin_note: null, created_at: now, updated_at: now });
    },
    setReturnStatus: (id, status, note) => save(returns, id, {
      status, admin_note: note ?? returns.get(id).admin_note, updated_at: new Date(),
    }),
    getPaymentById: (orderId, id) => byOrder(payments, orderId).find((row) => row.id === id),
    listOrderPayments: (id) => byOrder(payments, id),
    listOrderRefunds: (id) => byOrder(refunds, id).map((row) => {
      const request = returns.get(row.return_request_id);
      return { ...row, inspection_report_id: request.inspection_report_id, inspection_item_index: request.inspection_item_index };
    }),
    addRefund(data) {
      if ([...refunds.values()].some((refund) => refund.reference_code === data.reference_code)) return undefined;
      return create(refunds, { ...data, refunded_at: new Date() });
    },
    setOrderRefunded(id, amount) {
      const order = orders.get(id);
      return save(orders, id, {
        refunded_amount_vnd: amount,
        payment_status: amount === order.paid_amount_vnd ? 'refunded' : order.payment_status,
      });
    },
    creditWallet(id, amount) {
      const current = wallets.get(id);
      if (current === undefined || current + amount > 999999999999999) return undefined;
      wallets.set(id, current + amount);
      return { wallet_balance: current + amount };
    },
  };
}
