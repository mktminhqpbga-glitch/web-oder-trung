import { unitPrice } from './variants.js';
import { config } from '../config/env.js';
import Decimal from 'decimal.js';

import { defaults, quote } from './shopPricing.js';
import { uuidPattern } from '../middleware/session.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { nextOrderCode } from './paymentConfigService.js';
import { expireAwaitingTransfer } from './paymentLedger.js';
import { warrantySnapshot } from './warranty.js';
import { calculatePricing } from './pricingService.js';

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
    via_link: item.via_link === true,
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
    if (process.env.NODE_ENV === 'production' && product.crawl_info_json?.fallback_used) {
      throw new HttpError(409, 'Không thể đặt hàng từ dữ liệu mẫu.');
    }
    const viaLink = item.via_link || product.source_type === 'customer_link';
    if (session && viaLink && !enabled) {
      throw new HttpError(409, 'Tính năng đặt sản phẩm theo link khách hàng đang tắt.');
    }
    return { ...item, unit_price_cny: unitPrice(product,item), source_type: viaLink ? 'customer_link' : product.source_type, via_link: viaLink };
  });
}

export function priceItems(items, rates = defaults) {
  const subtotal = items.reduce(
    (sum, item) => sum.plus(new Money(item.unit_price_cny).times(item.quantity)),
    new Money(0),
  );
  try {
    const totals = calculatePricing({
      price_cny: subtotal,
      quantity: 1,
      exchange_rate: rates.exchange_rate,
      service_fee_percent: rates.service_fee_percent,
    });
    return quote(totals, items, rates);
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
  const path = token ? `/api/orders/inspection-qr/${token}` : null;
  return {
    ...order,
    china_shipping_vnd: Number(row.china_shipping_vnd ?? 0),
    local_shipping_vnd: Number(row.local_shipping_vnd ?? 0),
    due_vnd: Number(row.due_vnd ?? total),
    due_now_vnd: refunded || row.status === 'cancelled' ? 0 : Math.max(0, Number(row.due_vnd ?? total) - paid),
    total_cny: Number(row.total_cny),
    exchange_rate: Number(row.exchange_rate),
    service_fee_vnd: Number(service_fee),
    total_vnd: total,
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

export async function placeOrder(db, session, items, cartId = null, input = {}) {
  if (session.userId && !await db.getUser(session.userId)) {
    throw new HttpError(404, 'Không tìm thấy người dùng.');
  }
  const lines = await snapshotPrices(db, items, session);
  const settings = await db.getPaymentConfig('read');
  const totals = priceItems(lines, settings.rates);
  const plan = input.plan ?? 'full';
  if (!['full','deposit'].includes(plan)) throw new HttpError(400, 'Lựa chọn thanh toán không hợp lệ.');
  const due = plan === 'deposit' ? totals.deposit_vnd : totals.total_vnd;
  if ((input.expected_total != null && input.expected_total !== totals.total_vnd) ||
      (input.expected_due != null && input.expected_due !== due)) {
    throw new HttpError(409, 'Giá đã thay đổi. Tải lại giỏ để kiểm tra trước khi đặt.');
  }
  const recipient = input.plan ? await db.getRecipient(session) : null;
  if (input.plan && !recipient) throw new HttpError(400, 'Vui lòng lưu người nhận trước khi đặt.');
  const row = await db.insertOrder({
    user_id: session.userId,
    cookie_session_id: session.cookieSessionId,
    cart_id: cartId,
    order_code: await nextOrderCode(db),
    plan, due_vnd: due, china_shipping_vnd: totals.china_shipping_vnd, local_shipping_vnd: totals.local_shipping_vnd,
    total_cny: totals.total_cny,
    exchange_rate: totals.exchange_rate,
    service_fee: totals.service_fee_vnd,
    total_vnd: totals.total_vnd,
    payment_status: totals.total_vnd === 0 ? 'paid' : 'unpaid',
  }, lines);
  if (!recipient) return orderResponse(row);
  const saved = await db.snapshotRecipient(row.id, recipient);
  return orderResponse({ ...saved, items: row.items });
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
    return placeOrder(db, session, normalized, null, input);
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
