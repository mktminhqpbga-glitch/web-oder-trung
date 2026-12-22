import { randomUUID } from 'node:crypto';

import { pool } from '../config/database.js';
import { memoryAfterSales, postgresAfterSales } from './afterSalesStore.js';
import { memoryCheckout, postgresCheckout } from './checkoutStore.js';
import { defaultCategories, memoryCatalog, postgresCatalog } from './catalogStore.js';
import { store } from './store.js';
import { memoryChat, postgresChat } from './supportChatStore.js';
import { memoryAccounts, postgresAccounts } from './accountStore.js';
import { memoryOperations, postgresOperations } from './operationsStore.js';
import { memoryBanners, postgresBanners } from './bannerStore.js';

const orderOwner = `(
  o.user_id = $1 OR (o.user_id IS NULL AND o.cookie_session_id = $2)
)`;
const orderLines = `COALESCE(
  (SELECT jsonb_agg(to_jsonb(i) - 'order_id' ORDER BY i.id)
   FROM order_items i WHERE i.order_id = o.id), '[]'::jsonb
) AS items`;

function postgresCommerce(client) {
  const one = async (sql, params) => (await client.query(sql, params)).rows[0];
  const many = async (sql, params) => (await client.query(sql, params)).rows;
  return {
    ...postgresCheckout(client),
    ...postgresAfterSales(client),
    ...postgresCatalog(client),
    ...postgresChat(client),
    ...postgresAccounts(client),
    ...postgresOperations(client),
    ...postgresBanners(client),
    findProducts: (ids) => store.findProducts(ids, client),

    async lockCarts(sessions) {
      const keys = new Set(sessions.map(({ userId, cookieSessionId }) =>
        userId ? `cart:user:${userId}` : `cart:cookie:${cookieSessionId}`));
      for (const key of [...keys].sort()) {
        await client.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [key]);
      }
    },

    getCart({ userId, cookieSessionId }) {
      return one(
        `SELECT * FROM carts WHERE status = 'active'
         AND (user_id = $1 OR ($1::uuid IS NULL AND user_id IS NULL AND cookie_session_id = $2))`,
        [userId, cookieSessionId],
      );
    },

    createCart({ userId, cookieSessionId }) {
      return one('INSERT INTO carts (user_id, cookie_session_id) VALUES ($1, $2) RETURNING *',
        [userId, cookieSessionId]);
    },

    setCartStatus(id, status) {
      return one('UPDATE carts SET status = $2, updated_at = clock_timestamp() WHERE id = $1 RETURNING *',
        [id, status]);
    },

    listCartItems(id) {
      return many('SELECT * FROM cart_items WHERE cart_id = $1 ORDER BY created_at, id', [id]);
    },

    saveCartItem(cartId, item) {
      return one(
        `INSERT INTO cart_items (cart_id, product_id, sku_name, quantity, unit_price_cny, note)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (cart_id, product_id, COALESCE(sku_name, ''))
         DO UPDATE SET quantity = EXCLUDED.quantity, unit_price_cny = EXCLUDED.unit_price_cny, note = EXCLUDED.note
         RETURNING *`,
        [cartId, item.product_id, item.sku_name, item.quantity, item.unit_price_cny, item.note],
      );
    },

    deleteCartItem(cartId, itemId) {
      return one('DELETE FROM cart_items WHERE cart_id = $1 AND id = $2 RETURNING id', [cartId, itemId]);
    },

    getUser(id) {
      return one('SELECT id, name, email, role, wallet_balance FROM users WHERE id = $1', [id]);
    },

    debitWallet(id, amount) {
      return one(
        `UPDATE users SET wallet_balance = wallet_balance - $2
         WHERE id = $1 AND wallet_balance >= $2 RETURNING wallet_balance`,
        [id, amount],
      );
    },

    getOrder(id, session, trusted) {
      return one(
        `SELECT o.* FROM orders o WHERE id = $3 AND ($4::boolean OR ${orderOwner}) FOR UPDATE`,
        [session.userId, session.cookieSessionId, id, trusted],
      );
    },

    listOrders(session) {
      return many(
        `SELECT o.*, ${orderLines} FROM orders o
         WHERE ${orderOwner}
         ORDER BY o.created_at DESC, o.id DESC`,
        [session.userId, session.cookieSessionId],
      );
    },
    listAdminOrders(limit, offset, query) {
      return many(
        `SELECT * FROM orders WHERE strpos(lower(concat_ws(' ',order_code,customer_name,phone)), lower($3::text)) > 0
         ORDER BY created_at DESC, id DESC LIMIT $1 OFFSET $2`,
        [limit, offset, query],
      );
    },

    ordersWithExpiredTransfers(session) {
      return many(
        `SELECT o.id FROM orders o JOIN transfer_intents t ON t.order_id = o.id
         WHERE ${orderOwner} AND t.status = 'awaiting_transfer' AND t.expires_at <= clock_timestamp()
         ORDER BY o.id FOR UPDATE OF o`,
        [session.userId, session.cookieSessionId],
      );
    },

    getOrderByCart(session, cartId) {
      return one(
        `SELECT o.*, ${orderLines} FROM orders o WHERE ${orderOwner} AND o.cart_id = $3`,
        [session.userId, session.cookieSessionId, cartId],
      );
    },

    async insertOrder(order, items) {
      const row = await one(
        `INSERT INTO orders (
           user_id, cookie_session_id, total_cny, exchange_rate, service_fee, total_vnd, payment_status, cart_id, order_code
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING *`,
        [
          order.user_id, order.cookie_session_id, order.total_cny, order.exchange_rate,
          order.service_fee, order.total_vnd, order.payment_status, order.cart_id, order.order_code,
        ],
      );
      const lines = await many(
        `INSERT INTO order_items (order_id, product_id, sku_name, quantity, unit_price_cny, note, source_type, product_title, source_url)
         SELECT $1, i.product_id, i.sku_name, i.quantity, i.unit_price_cny, i.note, i.source_type, i.product_title, i.source_url
         FROM jsonb_to_recordset($2::jsonb)
           AS i(product_id uuid, sku_name text, quantity integer, unit_price_cny numeric, note text, source_type text, product_title text, source_url text)
         RETURNING id, product_id, sku_name, quantity, unit_price_cny, note, source_type, product_title, source_url`,
        [row.id, JSON.stringify(items)],
      );
      return { ...row, items: lines };
    },

    getPayment(reference) {
      return one('SELECT * FROM payments WHERE reference_code = $1', [reference]);
    },

    insertPayment(payment) {
      return one(
        `INSERT INTO payments (order_id, user_id, cookie_session_id, method, amount_vnd, reference_code)
         VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (reference_code) DO NOTHING RETURNING *`,
        [
          payment.order_id, payment.user_id, payment.cookie_session_id, payment.method,
          payment.amount_vnd, payment.reference_code,
        ],
      );
    },

    completePayment(id) {
      return one(
        "UPDATE payments SET status = 'completed', paid_at = clock_timestamp() WHERE id = $1 RETURNING *",
        [id],
      );
    },

    setOrderPaid(id, amount, status) {
      return one('UPDATE orders SET paid_amount_vnd = $2, payment_status = $3 WHERE id = $1 RETURNING *',
        [id, amount, status]);
    },
  };
}

async function runPostgres(work) {
  const client = await pool.connect();
  let releaseError;
  try {
    await client.query('BEGIN');
    const result = await work(postgresCommerce(client));
    await client.query('COMMIT');
    return result;
  } catch (error) {
    try {
      await client.query('ROLLBACK');
    } catch (rollbackError) {
      releaseError = rollbackError;
    }
    throw error;
  } finally {
    client.release(releaseError);
  }
}

const demoUser = '00000000-0000-4000-8000-000000000001';
const demoAdmin = '00000000-0000-4000-8000-000000000002';
let memoryState = {
  wallets: new Map([[demoUser, 500000], [demoAdmin, 0]]),
  accounts: new Map([
    [demoUser, {id:demoUser,name:'Khách mẫu',email:'customer@example.test',role:'customer',password_hash:null}],
    [demoAdmin, {id:demoAdmin,name:'Quản trị mẫu',email:'admin@example.test',role:'admin',password_hash:null}],
  ]),
  revokedSessions: new Map(),
  authAttempts: new Map(),
  chargeQuotes: new Map(),
  orderEvents: new Map(),
  carts: new Map(),
  cartItems: new Map(),
  orders: new Map(),
  payments: new Map(),
  checkoutMeta: new Map(),
  recipients: new Map(),
  intents: new Map(),
  inspections: new Map(),
  returns: new Map(),
  refunds: new Map(),
  productGrants: new Map(),
  categories: new Map(defaultCategories.map((row) => [row.slug, row])),
  chatConversations: new Map(),
  chatMessages: new Map(),
  chatMeta: new Map(),
  banners: new Map(),
  bannerTopics: new Map(),
};

function memoryCommerce(state) {
  const { wallets, carts, cartItems, orders, payments, intents } = state;
  const date = () => new Date().toISOString();
  const ownsOrder = (order, { userId, cookieSessionId }) =>
    order.user_id ? order.user_id === userId : order.cookie_session_id === cookieSessionId;
  return {
    ...memoryCheckout(state),
    ...memoryAfterSales(state),
    ...memoryCatalog(state),
    ...memoryChat(state),
    ...memoryAccounts(state),
    ...memoryOperations(state),
    ...memoryBanners(state),
    findProducts: (ids) => store.findProducts(ids),
    lockCarts() {
      // runMemory serializes all commerce operations.
    },
    getCart({ userId, cookieSessionId }) {
      return [...carts.values()].find((cart) => cart.status === 'active' &&
        (userId ? cart.user_id === userId : !cart.user_id && cart.cookie_session_id === cookieSessionId));
    },
    createCart({ userId, cookieSessionId }) {
      const cart = {
        id: randomUUID(), user_id: userId, cookie_session_id: cookieSessionId, status: 'active',
        created_at: date(), updated_at: date(),
      };
      carts.set(cart.id, cart);
      return cart;
    },
    setCartStatus(id, status) {
      const cart = { ...carts.get(id), status, updated_at: date() };
      carts.set(id, cart);
      return cart;
    },
    listCartItems(id) {
      return [...cartItems.values()].filter((item) => item.cart_id === id)
        .sort((a, b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id));
    },
    saveCartItem(cartId, item) {
      const previous = [...cartItems.values()].find((row) => row.cart_id === cartId &&
        row.product_id === item.product_id && row.sku_name === item.sku_name);
      const row = {
        product_id: item.product_id, sku_name: item.sku_name, quantity: item.quantity,
        unit_price_cny: item.unit_price_cny, note: item.note, cart_id: cartId,
        id: previous?.id ?? randomUUID(), created_at: previous?.created_at ?? date(),
      };
      cartItems.set(row.id, row);
      return row;
    },
    deleteCartItem(cartId, itemId) {
      if (cartItems.get(itemId)?.cart_id !== cartId) return undefined;
      cartItems.delete(itemId);
      return { id: itemId };
    },
    getUser(id) {
      return wallets.has(id) ? {
        id, name: state.accounts.get(id)?.name, email: state.accounts.get(id)?.email,
        role: state.accounts.get(id)?.role ?? 'customer', wallet_balance: wallets.get(id),
      } : undefined;
    },
    debitWallet(id, amount) {
      const balance = wallets.get(id);
      if (balance === undefined || balance < amount) return undefined;
      wallets.set(id, balance - amount);
      return { wallet_balance: balance - amount };
    },
    getOrder(id, session, trusted) {
      const order = orders.get(id);
      return order && (trusted || ownsOrder(order, session)) ? order : undefined;
    },
    listOrders(session) {
      return [...orders.values()].filter((order) => ownsOrder(order, session))
        .sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id));
    },
    listAdminOrders(limit, offset, query) {
      return [...orders.values()].filter(row => [row.order_code,row.customer_name,row.phone].filter(Boolean)
        .join(' ').toLowerCase().includes(query.toLowerCase())).sort((a, b) => b.created_at.localeCompare(a.created_at) ||
        b.id.localeCompare(a.id)).slice(offset, offset + limit);
    },
    ordersWithExpiredTransfers(session) {
      return [...intents.values()]
        .filter((intent) => intent.status === 'awaiting_transfer' && intent.expires_at <= Date.now())
        .map((intent) => orders.get(intent.order_id))
        .filter((order) => ownsOrder(order, session));
    },
    getOrderByCart(session, cartId) {
      return [...orders.values()].find((order) => order.cart_id === cartId && ownsOrder(order, session));
    },
    insertOrder(order, items) {
      const row = {
        customer_name: null, phone: null, shipping_address: null, zalo_phone: null,
        payment_method_selected: null, transfer_status: null,
        qr_check_token: randomUUID(), delivered_at: null, refunded_amount_vnd: 0, additional_fee_vnd: 0,
        warranty_status: 'not_started', warranty_started_at: null, warranty_expires_at: null,
        ...order, id: randomUUID(), status: 'pending', paid_amount_vnd: 0, created_at: date(),
        items: items.map((item) => ({
          id: randomUUID(), product_id: item.product_id, quantity: item.quantity,
          sku_name: item.sku_name, unit_price_cny: item.unit_price_cny,
          note: item.note,
          product_title: item.product_title, source_url: item.source_url,
          source_type: item.source_type,
        })),
      };
      orders.set(row.id, row);
      return row;
    },
    getPayment(reference) {
      return payments.get(reference);
    },
    insertPayment(payment) {
      if (payments.has(payment.reference_code)) return undefined;
      const row = { ...payment, id: randomUUID(), status: 'pending', paid_at: null, created_at: date() };
      payments.set(row.reference_code, row);
      return row;
    },
    completePayment(id) {
      const previous = [...payments.values()].find((payment) => payment.id === id);
      const payment = { ...previous, status: 'completed', paid_at: date() };
      payments.set(payment.reference_code, payment);
      return payment;
    },
    setOrderPaid(id, amount, status) {
      const row = { ...orders.get(id), paid_amount_vnd: amount, payment_status: status };
      orders.set(id, row);
      return row;
    },
  };
}

let pendingWork = Promise.resolve();
function runMemory(work) {
  const task = pendingWork.then(async () => {
    const snapshot = Object.fromEntries(Object.entries(memoryState).map(([key, map]) => [key, new Map(map)]));
    const result = await work(memoryCommerce(snapshot));
    memoryState = snapshot;
    return result;
  });
  pendingWork = task.catch(() => {});
  return task;
}

export const withCommerce = pool ? runPostgres : runMemory;
