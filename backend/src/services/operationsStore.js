import { randomUUID } from 'node:crypto';

export function postgresOperations(client) {
  const one = async (sql, args) => (await client.query(sql, args)).rows[0];
  const many = async (sql, args) => (await client.query(sql, args)).rows;
  return {
    addOrderEvent(orderId, key, type, message) {
      return one(
        `INSERT INTO order_events (order_id,event_key,type,message) VALUES ($1,$2,$3,$4)
        ON CONFLICT (order_id,event_key) DO NOTHING RETURNING *`,
        [orderId, key, type, message],
      );
    },
    listOrderEvents: (id, offset) =>
      many(
        'SELECT id,type,message,created_at FROM order_events WHERE order_id=$1 ORDER BY created_at DESC,id DESC LIMIT 50 OFFSET $2',
        [id, offset],
      ),
    listQuotes: (id) =>
      many('SELECT * FROM order_charge_quotes WHERE order_id=$1 ORDER BY created_at DESC,id DESC', [id]),
    addQuote(row) {
      return one(
        `INSERT INTO order_charge_quotes (order_id,reference_code,weight_kg,domestic_shipping_cny,
        rate_per_kg_vnd,other_fee_vnd,exchange_rate,amount_vnd,reason,admin_user_id)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING *`,
        [
          row.order_id,
          row.reference_code,
          row.weight_kg,
          row.domestic_shipping_cny,
          row.rate_per_kg_vnd,
          row.other_fee_vnd,
          row.exchange_rate,
          row.amount_vnd,
          row.reason,
          row.admin_user_id,
        ],
      );
    },
    setQuoteStatus: (id, status) =>
      one(
        `UPDATE order_charge_quotes SET status=$2,
      accepted_at=CASE WHEN $2='accepted' THEN clock_timestamp() ELSE NULL END WHERE id=$1 RETURNING *`,
        [id, status],
      ),
    addOrderFees(id, amount) {
      return one(
        `UPDATE orders SET additional_fee_vnd=additional_fee_vnd+$2,total_vnd=total_vnd+$2,
        payment_status=CASE WHEN paid_amount_vnd=0 THEN 'unpaid' ELSE 'partial' END WHERE id=$1 RETURNING *`,
        [id, amount],
      );
    },
    async operationsSummary() {
      const counts = await one(`SELECT
        (SELECT count(*)::int FROM transfer_intents WHERE status='pending_verification') AS pending_transfers,
        (SELECT count(*)::int FROM return_requests WHERE status='requested') AS pending_returns,
        (SELECT count(*)::int FROM order_inspection_reports WHERE has_issue AND admin_reviewed_at IS NULL) AS unreviewed_inspections,
        (SELECT count(*)::int FROM support_conversations WHERE expires_at IS NULL OR expires_at>clock_timestamp()) AS active_chats,
        (SELECT count(*)::int FROM order_charge_quotes WHERE status='proposed') AS pending_quotes,
        (SELECT count(*)::int FROM transfer_intents WHERE status='awaiting_transfer' AND expires_at<=clock_timestamp()) AS overdue_transfers`);
      const tasks = await many(`SELECT * FROM (
        SELECT t.id,t.order_id,o.order_code,'transfer' AS type,t.created_at FROM transfer_intents t JOIN orders o ON o.id=t.order_id WHERE t.status='pending_verification'
        UNION ALL SELECT r.id,r.order_id,o.order_code,'return',r.created_at FROM return_requests r JOIN orders o ON o.id=r.order_id WHERE r.status='requested'
        UNION ALL SELECT r.id,r.order_id,o.order_code,'inspection',r.submitted_at FROM order_inspection_reports r JOIN orders o ON o.id=r.order_id WHERE r.has_issue AND r.admin_reviewed_at IS NULL
        UNION ALL SELECT q.id,q.order_id,o.order_code,'quote',q.created_at FROM order_charge_quotes q JOIN orders o ON o.id=q.order_id WHERE q.status='proposed'
        ) work ORDER BY created_at DESC,id DESC LIMIT 30`);
      return { counts, tasks };
    },
  };
}

export function memoryOperations({
  orderEvents,
  chargeQuotes,
  orders,
  intents,
  returns,
  inspections,
  chatConversations,
}) {
  const sort = (rows) =>
    rows.sort((a, b) => new Date(b.created_at) - new Date(a.created_at) || b.id.localeCompare(a.id));
  return {
    addOrderEvent(orderId, key, type, message) {
      if ([...orderEvents.values()].some((row) => row.order_id === orderId && row.event_key === key))
        return undefined;
      const row = {
        id: randomUUID(),
        order_id: orderId,
        event_key: key,
        type,
        message,
        created_at: new Date(),
      };
      orderEvents.set(row.id, row);
      return row;
    },
    listOrderEvents(id, offset) {
      return sort([...orderEvents.values()].filter((row) => row.order_id === id))
        .slice(offset, offset + 50)
        .map(({ id, type, message, created_at }) => ({ id, type, message, created_at }));
    },
    listQuotes: (id) => sort([...chargeQuotes.values()].filter((row) => row.order_id === id)),
    addQuote(data) {
      const row = {
        ...data,
        id: randomUUID(),
        status: 'proposed',
        created_at: new Date(),
        accepted_at: null,
      };
      chargeQuotes.set(row.id, row);
      return row;
    },
    setQuoteStatus(id, status) {
      const row = { ...chargeQuotes.get(id), status, accepted_at: status === 'accepted' ? new Date() : null };
      chargeQuotes.set(id, row);
      return row;
    },
    addOrderFees(id, amount) {
      const old = orders.get(id);
      const row = {
        ...old,
        additional_fee_vnd: (old.additional_fee_vnd ?? 0) + amount,
        total_vnd: old.total_vnd + amount,
        payment_status: old.paid_amount_vnd === 0 ? 'unpaid' : 'partial',
      };
      orders.set(id, row);
      return row;
    },
    operationsSummary() {
      const transfers = [...intents.values()].filter((row) => row.status === 'pending_verification');
      const requests = [...returns.values()].filter((row) => row.status === 'requested');
      const reports = [...inspections.values()].filter((row) => row.has_issue && !row.admin_reviewed_at);
      const quotes = [...chargeQuotes.values()].filter((row) => row.status === 'proposed');
      const tasks = [
        ...[transfers, requests, reports, quotes].flatMap((rows, index) =>
          rows.map((row) => ({
            id: row.id,
            order_id: row.order_id,
            order_code: orders.get(row.order_id).order_code,
            type: ['transfer', 'return', 'inspection', 'quote'][index],
            created_at: row.created_at ?? row.submitted_at,
          })),
        ),
      ];
      return {
        counts: {
          pending_transfers: transfers.length,
          pending_returns: requests.length,
          unreviewed_inspections: reports.length,
          pending_quotes: quotes.length,
          active_chats: [...chatConversations.values()].filter(
            (row) => !row.expires_at || row.expires_at > Date.now(),
          ).length,
          overdue_transfers: [...intents.values()].filter(
            (row) => row.status === 'awaiting_transfer' && row.expires_at <= Date.now(),
          ).length,
        },
        tasks: sort(tasks).slice(0, 30),
      };
    },
  };
}
