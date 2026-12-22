import Decimal from 'decimal.js';

import { config } from '../config/env.js';
import { uuidPattern } from '../middleware/session.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { nextOrderCode } from './paymentConfigService.js';
import { expireAwaitingTransfer } from './paymentLedger.js';
import { warrantySnapshot } from './warranty.js';
import { calculatePricing } from './pricingService.js';
import { purchaseBlocked } from './productData.js';

const Money = Decimal.clone({ precision: 40 });
export const maxOrderItems = 100;
export const maxQuantity = 2147483647;

export function requireUuid(value, field) {
  const normalized = typeof value === 'string' ? value.toLowerCase() : '';
  if (!uuidPattern.test(normalized)) throw new HttpError(400, `${field} phải là UUID.`);
  return normalized;
}

export function optionalText(value, field, max) {
  if (value == null) return null;
  if (typeof value !== 'string' || value.includes('\0') || value.length > max) {
    throw new HttpError(400, `${field} phải là chuỗi văn bản tối đa ${max} ký tự.`);
  }
  return value.trim() || null;
}

export function normalizeItem(item) {
  const productId = requireUuid(item?.product_id, 'product_id');
  if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > maxQuantity) {
    throw new HttpError(400, 'quantity phải là số nguyên dương trong phạm vi PostgreSQL integer.');
  }
  return {
    product_id: productId,
    quantity: item.quantity,
    sku_name: optionalText(item.sku_name, 'sku_name', 250),
    note: optionalText(item.note, 'note', 1000),
  };
}

export async function snapshotPrices(db, items, session) {
  const enabled = session ? (await db.getPaymentConfig('read')).customer_custom_link_enabled : false;
  const ids = [...new Set(items.map(({ product_id }) => product_id))];
  const products = await db.findProducts(ids);
  const customIds = products.filter((product) => product.source_type === 'customer_link').map(({ id }) => id);
  const grants = session && customIds.length ? await db.grantedProducts(session, customIds) : new Set();
  const byId = new Map(products.map((product) => [product.id, product]));
  return items.map((item) => {
    const product = byId.get(item.product_id);
    if (!product || (session && (!product.is_active ||
        (product.source_type === 'customer_link' && !grants.has(product.id))))) {
      throw new HttpError(404, `Không tìm thấy sản phẩm khả dụng ${item.product_id}.`);
    }
    if (session && product.source_type === 'customer_link' && !enabled) {
      throw new HttpError(409, 'Tính năng đặt sản phẩm theo link khách hàng đang tắt.');
    }
    if (session && purchaseBlocked(product)) {
      throw new HttpError(409, 'Shop cần xác minh sản phẩm và giá từ link gốc trước khi bạn đặt hàng.');
    }
    if (session && product.crawl_info_json?.reviewed_at && product.skus?.length &&
        !product.skus.includes(item.sku_name)) {
      throw new HttpError(409, 'Mẫu mã đã thay đổi. Vui lòng chọn lại từ sản phẩm.');
    }
    return { ...item, unit_price_cny: Number(product.price_cny), source_type: product.source_type,
      product_title: product.title_vi || product.title_cn, source_url: product.source_url };
  });
}

export function priceItems(items) {
  const subtotal = items.reduce(
    (sum, item) => sum.plus(new Money(item.unit_price_cny).times(item.quantity)),
    new Money(0),
  );
  try {
    const totals = calculatePricing({
      price_cny: subtotal,
      quantity: 1,
      exchange_rate: config.exchangeRate,
      service_fee_percent: config.serviceFeePercent,
    });
    return {
      ...totals,
      subtotal_vnd: totals.total_vnd - totals.service_fee_vnd,
      exchange_rate: config.exchangeRate,
      service_fee_percent: Number(config.serviceFeePercent),
    };
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new HttpError(400, 'Tổng tiền vượt phạm vi lưu trữ.');
  }
}

export function orderResponse(row) {
  const { cookie_session_id: _cookie, qr_check_token: token, service_fee, items, ...order } = row;
  const total = Number(row.total_vnd);
  const paid = Number(row.paid_amount_vnd);
  const refunded = Number(row.refunded_amount_vnd ?? 0);
  const additional = Number(row.additional_fee_vnd ?? 0);
  const path = token ? `/api/orders/inspection-qr/${token}` : null;
  return {
    ...order,
    total_cny: Number(row.total_cny),
    exchange_rate: Number(row.exchange_rate),
    service_fee_vnd: Number(service_fee),
    total_vnd: total,
    base_total_vnd: total - additional,
    additional_fee_vnd: additional,
    paid_amount_vnd: paid,
    refunded_amount_vnd: refunded,
    net_paid_amount_vnd: paid - refunded,
    remaining_amount_vnd: refunded ? 0 : total - paid,
    fulfillment_status: row.status,
    inspection_qr: token ? { token, path, payload: config.shopPublicOrigin ? config.shopPublicOrigin + path : path } : null,
    ...warrantySnapshot(row),
    ...(items && { items: items.map((item) => ({ ...item, unit_price_cny: Number(item.unit_price_cny) })) }),
  };
}

export async function requireOrder(db, session, id, trusted = false) {
  const order = await db.getOrder(id, session, trusted);
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  return order;
}

export function checkRequestedUser(session, userId) {
  if (userId != null && requireUuid(userId, 'user_id') !== session.userId) {
    throw new HttpError(403, 'Hãy liên kết tài khoản với phiên trước khi dùng user_id.');
  }
}

export async function placeOrder(db, session, items, cartId = null, checkLines) {
  if (session.userId && !await db.getUser(session.userId)) {
    throw new HttpError(404, 'Không tìm thấy người dùng.');
  }
  const lines = await snapshotPrices(db, items, session);
  checkLines?.(lines);
  const totals = priceItems(lines);
  const row = await db.insertOrder({
    user_id: session.userId,
    cookie_session_id: session.cookieSessionId,
    cart_id: cartId,
    order_code: await nextOrderCode(db),
    total_cny: totals.total_cny,
    exchange_rate: totals.exchange_rate,
    service_fee: totals.service_fee_vnd,
    total_vnd: totals.total_vnd,
    payment_status: totals.total_vnd === 0 ? 'paid' : 'unpaid',
  }, lines);
  await db.addOrderEvent(row.id,'created','order_created','Đơn hàng đã được tạo. Bạn có thể chọn phương thức thanh toán và theo dõi tại đây.');
  return orderResponse(row);
}

export function createOrder(session, input) {
  checkRequestedUser(session, input?.user_id);
  const items = input?.items;
  if (!Array.isArray(items) || items.length === 0 || items.length > maxOrderItems) {
    throw new HttpError(400, 'Một đơn phải có từ 1 đến 100 dòng sản phẩm.');
  }
  const normalized = items.map(normalizeItem);
  return withCommerce(async (db) => {
    // Serialize guest-link access with account migration, just as cart checkout does.
    await db.lockCarts([session]);
    return placeOrder(db, session, normalized);
  });
}

export function listOrders(session) {
  return withCommerce(async (db) => {
    for (const order of await db.ordersWithExpiredTransfers(session)) {
      await expireAwaitingTransfer(db, order);
    }
    return (await db.listOrders(session)).map(orderResponse);
  });
}
