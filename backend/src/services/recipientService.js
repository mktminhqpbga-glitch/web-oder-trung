import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';

function requiredText(value, field, max) {
  if (typeof value !== 'string' || !value.trim() || value.length > max || /[\x00-\x1f\x7f]/.test(value)) {
    throw new HttpError(400, `${field} phải là văn bản hợp lệ, tối đa ${max} ký tự.`);
  }
  return value.trim();
}

function phone(value, field) {
  const result = requiredText(value, field, 32).replace(/[ ().-]/g, '');
  if (!/^\+?\d{8,15}$/.test(result)) throw new HttpError(400, `${field} không hợp lệ.`);
  return result;
}

export function readRecipient(session) {
  return withCommerce(async (db) => await db.getRecipient(session) ?? null);
}

export function normalizeRecipient(input) {
  if (input?.copy_phone_to_zalo != null && typeof input.copy_phone_to_zalo !== 'boolean') {
    throw new HttpError(400, 'copy_phone_to_zalo phải là boolean.');
  }
  const number = phone(input?.phone, 'phone');
  const data = {
    customer_name: requiredText(input?.customer_name, 'customer_name', 120),
    phone: number,
    shipping_address: requiredText(typeof input?.shipping_address==='string'
      ? input.shipping_address.replace(/\r\n?|\n/g,' ') : input?.shipping_address, 'shipping_address', 500),
    zalo_phone: input?.copy_phone_to_zalo === true
      ? number
      : input?.zalo_phone == null || input.zalo_phone === '' ? null : phone(input.zalo_phone, 'zalo_phone'),
  };
  return data;
}

export function saveRecipient(session, input) {
  const data = normalizeRecipient(input);
  return withCommerce(async (db) => {
    if (session.userId && !await db.getUser(session.userId)) throw new HttpError(404, 'Không tìm thấy người dùng.');
    return db.saveRecipient(session, data);
  });
}

export async function requireOrderRecipient(db, order) {
  if (order.customer_name && order.phone && order.shipping_address) return order;
  const recipient = await db.getRecipient({ userId: order.user_id, cookieSessionId: order.cookie_session_id });
  if (!recipient?.customer_name || !recipient.phone || !recipient.shipping_address) {
    throw new HttpError(409, 'Cần lưu tên, số điện thoại và địa chỉ người nhận trước khi thanh toán.');
  }
  return db.snapshotRecipient(order.id, recipient);
}
