import { verifyPaymentConfirmation } from '../middleware/session.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { orderResponse, requireOrder, requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import {
  checkPayable, completePending, expireAwaitingTransfer, insertPending, paymentAmount, paymentReference,
} from './paymentLedger.js';
import { requireOrderRecipient } from './recipientService.js';

const methods = new Set(['wallet', 'bank_transfer', 'manual']);

function paymentResponse(payment, order, replayed, wallet) {
  const { cookie_session_id: _cookie, ...publicPayment } = payment;
  const { items: _items, ...summary } = orderResponse(order);
  return {
    payment: { ...publicPayment, amount_vnd: Number(payment.amount_vnd) },
    order: summary,
    replayed,
    ...(wallet && { wallet_balance_vnd: Number(wallet.wallet_balance) }),
  };
}

export function recordPayment(session, orderId, input, proof) {
  const id = requireUuid(orderId, 'order_id');
  const method = input?.method;
  if (!methods.has(method)) throw new HttpError(400, 'Phương thức thanh toán không hợp lệ.');
  const amount = paymentAmount(input.amount_vnd);
  const reference = paymentReference(input.reference_code);
  if (input.confirmed != null && typeof input.confirmed !== 'boolean') {
    throw new HttpError(400, 'confirmed phải là boolean.');
  }

  const walletPayment = method === 'wallet';
  const trusted = !walletPayment && input.confirmed === true;
  if (trusted) verifyPaymentConfirmation(proof);
  if (walletPayment && !session.userId) throw new HttpError(403, 'Cần liên kết tài khoản để dùng ví.');
  const shouldComplete = walletPayment || trusted;

  return withCommerce(async (db) => {
    let order = await db.getOrder(id, session, trusted);
    if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
    let payment = await db.getPayment(reference);
    if (payment && (payment.order_id !== id || payment.method !== method || Number(payment.amount_vnd) !== amount ||
        (walletPayment && payment.user_id !== session.userId))) {
      throw new HttpError(409, 'reference_code đã được dùng cho một thanh toán khác.');
    }
    if (payment?.status === 'failed') throw new HttpError(409, 'Thanh toán này đã thất bại. Hãy dùng mã mới.');
    if (payment && (payment.status === 'completed' || !shouldComplete)) {
      return paymentResponse(payment, order, true);
    }
    if (!payment && method === 'bank_transfer') {
      throw new HttpError(409, 'Hãy tạo lượt chuyển khoản và dùng luồng đối soát lượt.');
    }
    if (!payment && !walletPayment && !order.payment_method_selected) {
      throw new HttpError(409, 'Cần chọn phương thức thanh toán cho đơn trước.');
    }
    const active = await expireAwaitingTransfer(db, order);
    if (!active && order.transfer_status === 'awaiting_transfer') order = { ...order, transfer_status: 'expired' };
    checkPayable(order, amount, Number(active?.amount_vnd ?? 0));
    order = await requireOrderRecipient(db, order);

    if (!payment) {
      payment = await insertPending(db, order, {
        method, amount, reference, userId: walletPayment ? session.userId : order.user_id,
      });
    }
    if (!shouldComplete) return paymentResponse(payment, order, false);

    let wallet;
    if (walletPayment) {
      if (!order.payment_method_selected) {
        order = await db.setOrderPaymentMethod(order.id, 'wallet');
      }
      wallet = await db.debitWallet(session.userId, amount);
      if (!wallet) throw new HttpError(409, 'Số dư ví không đủ.');
    }
    const completed = await completePending(db, order, payment);
    return paymentResponse(completed.payment, completed.order, false, wallet);
  });
}

export function listPayments(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    await requireOrder(db, session, id);
    const payments = await db.listOrderPayments(id);
    return { payments: payments.map(({ cookie_session_id: _cookie, ...row }) => ({
      ...row, amount_vnd: Number(row.amount_vnd),
    })) };
  });
}

export function adminConfirmPayment(session, orderId, paymentId, input) {
  const id = requireUuid(orderId, 'order_id');
  const receipt = requireUuid(paymentId, 'payment_id');
  const amount = paymentAmount(input?.amount_vnd);
  if (input.confirmed !== true) throw new HttpError(400, 'Cần xác nhận đã nhận tiền thực tế.');
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    let order = await requireOrder(db, session, id, true);
    const payment = await db.getPaymentById(id, receipt);
    if (!payment) throw new HttpError(404, 'Không tìm thấy thanh toán của đơn.');
    if (Number(payment.amount_vnd) !== amount) throw new HttpError(409, 'Số tiền thực nhận không khớp giao dịch.');
    if (payment.status === 'completed') return paymentResponse(payment, order, true);
    if (payment.status !== 'pending' || payment.method === 'wallet') {
      throw new HttpError(409, 'Giao dịch này không thể xác nhận thủ công.');
    }
    const active = await expireAwaitingTransfer(db, order);
    checkPayable(order, amount, Number(active?.amount_vnd ?? 0));
    order = await requireOrderRecipient(db, order);
    const completed = await completePending(db, order, payment);
    return paymentResponse(completed.payment, completed.order, false);
  });
}
