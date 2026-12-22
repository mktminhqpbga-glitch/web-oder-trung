import { HttpError } from './httpError.js';

export function paymentAmount(amount) {
  if (!Number.isSafeInteger(amount) || amount < 1 || amount > 999999999999999) {
    throw new HttpError(400, 'amount_vnd phải là số nguyên VND dương trong phạm vi lưu trữ.');
  }
  return amount;
}

export function paymentReference(value) {
  const reference = typeof value === 'string' ? value.trim() : '';
  if (!reference || reference.length > 128 || /[\x00-\x1f\x7f]/.test(reference)) {
    throw new HttpError(400, 'Cần reference_code hợp lệ, tối đa 128 ký tự.');
  }
  return reference;
}

export function remainingBalance(order) {
  return Number(order.total_vnd) - Number(order.paid_amount_vnd);
}

export function checkPayable(order, amount, reserved = 0) {
  if (order.status === 'cancelled' || order.payment_status === 'refunded' || Number(order.refunded_amount_vnd ?? 0) > 0) {
    throw new HttpError(409, 'Đơn hàng hiện không nhận thanh toán.');
  }
  if (amount > remainingBalance(order) - reserved) {
    throw new HttpError(409, reserved
      ? 'Số tiền vượt phần còn phải trả sau khi giữ chỗ cho lượt chuyển khoản hiện tại.'
      : 'Số tiền vượt số tiền còn phải trả.');
  }
}

export async function insertPending(db, order, { method, amount, reference, userId = order.user_id }) {
  const payment = await db.insertPayment({
    order_id: order.id,
    user_id: userId,
    cookie_session_id: order.cookie_session_id,
    method,
    amount_vnd: amount,
    reference_code: reference,
  });
  if (!payment) throw new HttpError(409, 'reference_code đã được dùng cho một thanh toán khác.');
  return payment;
}

export async function completePending(db, order, payment) {
  const amount = Number(payment.amount_vnd);
  const totalPaid = Number(order.paid_amount_vnd) + amount;
  const status = amount === remainingBalance(order) ? 'paid' : 'partial';
  const completed = await db.completePayment(payment.id);
  const updated = await db.setOrderPaid(order.id, totalPaid, status);
  await db.addOrderEvent(order.id,'payment:'+payment.id,'payment_completed',
    `Đã xác nhận thực thu ${amount.toLocaleString('vi-VN')} VND. ${status==='paid' ? 'Đơn đã thanh toán đủ.' : 'Đơn đã thanh toán một phần.'}`);
  return { payment: completed, order: updated };
}

export async function expireAwaitingTransfer(db, order) {
  const active = await db.activeIntent(order.id);
  if (active?.status !== 'awaiting_transfer' || await db.now() < active.expires_at) return active;
  await db.setIntentStatus(active.id, 'expired');
  await db.setOrderTransferStatus(order.id, 'expired');
  return undefined;
}
