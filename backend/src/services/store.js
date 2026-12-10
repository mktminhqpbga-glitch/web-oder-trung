import { randomUUID } from 'node:crypto';

import { pool } from '../config/database.js';
import { HttpError } from './httpError.js';

const demoUserId = '00000000-0000-4000-8000-000000000001';

function getProductPrices(productIds, products) {
  const prices = new Map(products.map((product) => [product.id, Number(product.price_cny)]));
  const missing = productIds.find((id) => !prices.has(id));
  if (missing) throw new HttpError(404, `Không tìm thấy sản phẩm ${missing}.`);
  return prices;
}

function orderResponse({ service_fee, ...row }, items) {
  return {
    ...row,
    total_cny: Number(row.total_cny),
    exchange_rate: Number(row.exchange_rate),
    service_fee_vnd: Number(service_fee),
    total_vnd: Number(row.total_vnd),
    items,
  };
}

const postgresStore = {
  async saveProduct(product) {
    const { rows: [row] } = await pool.query(
      `INSERT INTO products (source_url, platform, title_cn, title_vi, price_cny, images_json, skus_json)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (source_url) DO UPDATE SET
         platform = EXCLUDED.platform, title_cn = EXCLUDED.title_cn, title_vi = EXCLUDED.title_vi,
         price_cny = EXCLUDED.price_cny, images_json = EXCLUDED.images_json, skus_json = EXCLUDED.skus_json
       RETURNING id, source_url, platform, title_cn, title_vi, price_cny, created_at,
         images_json AS images, skus_json AS skus`,
      [
        product.source_url, product.platform, product.title_cn, product.title_vi,
        product.price_cny, JSON.stringify(product.images), JSON.stringify(product.skus),
      ],
    );
    return { ...row, price_cny: Number(row.price_cny) };
  },

  async createOrder(userId, productIds, buildOrder) {
    const client = await pool.connect();
    let releaseError;
    try {
      await client.query('BEGIN');
      const user = await client.query('SELECT id FROM users WHERE id = $1 FOR KEY SHARE', [userId]);
      if (!user.rowCount) throw new HttpError(404, 'Không tìm thấy người dùng.');

      const { rows: products } = await client.query(
        'SELECT id, price_cny FROM products WHERE id = ANY($1::uuid[]) FOR SHARE',
        [productIds],
      );
      const order = buildOrder(getProductPrices(productIds, products));

      const { rows: [row] } = await client.query(
        `INSERT INTO orders (user_id, total_cny, exchange_rate, service_fee, total_vnd)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`,
        [userId, order.total_cny, order.exchange_rate, order.service_fee_vnd, order.total_vnd],
      );

      const { rows: items } = await client.query(
        `INSERT INTO order_items (order_id, product_id, sku_name, quantity, unit_price_cny)
         SELECT $1, item.product_id, item.sku_name, item.quantity, item.unit_price_cny
         FROM jsonb_to_recordset($2::jsonb)
           AS item(product_id uuid, sku_name text, quantity integer, unit_price_cny numeric)
         RETURNING id, product_id, sku_name, quantity, unit_price_cny`,
        [row.id, JSON.stringify(order.items)],
      );

      await client.query('COMMIT');
      return orderResponse(row, items.map((item) => ({
        ...item,
        unit_price_cny: Number(item.unit_price_cny),
      })));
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
  },

  async listOrders() {
    const { rows } = await pool.query(
      `SELECT o.*,
         COALESCE(
           (SELECT jsonb_agg(to_jsonb(i) - 'order_id' ORDER BY i.id)
            FROM order_items AS i WHERE i.order_id = o.id),
           '[]'::jsonb
         ) AS items
       FROM orders AS o
       ORDER BY o.created_at DESC, o.id DESC`,
    );
    return rows.map(({ items, ...order }) => orderResponse(order, items));
  },
};

const productsByUrl = new Map();
const productsById = new Map();
const orders = [];

const memoryStore = {
  saveProduct(product) {
    const previous = productsByUrl.get(product.source_url);
    const row = {
      ...product,
      id: previous?.id ?? randomUUID(),
      created_at: previous?.created_at ?? new Date().toISOString(),
    };
    productsByUrl.set(row.source_url, row);
    productsById.set(row.id, row);
    return row;
  },

  createOrder(userId, productIds, buildOrder) {
    if (userId !== demoUserId) throw new HttpError(404, 'Không tìm thấy người dùng.');
    const products = productIds.map((id) => productsById.get(id)).filter(Boolean);
    const order = buildOrder(getProductPrices(productIds, products));
    const row = {
      ...order,
      id: randomUUID(),
      status: 'pending',
      created_at: new Date().toISOString(),
      items: order.items.map((item) => ({ ...item, id: randomUUID() })),
    };
    orders.unshift(row);
    return row;
  },

  listOrders() {
    return orders;
  },
};

export const store = pool ? postgresStore : memoryStore;
