import Decimal from 'decimal.js';

import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { optionalText, orderResponse, requireOrder, requireUuid } from './orderService.js';
import { requireDelivery } from './orderTrackingService.js';
import { requireAdmin } from './paymentConfigService.js';
import { expireAwaitingTransfer, paymentAmount, paymentReference } from './paymentLedger.js';

const Money = Decimal.clone({ precision: 40 });
function publicReturn({ cookie_session_id: _cookie, ...row }) {
  return row;
}

function publicRefund(row) {
  return { ...row, amount_vnd: Number(row.amount_vnd) };
}

async function getReturn(db, orderId, id) {
  const row = await db.getReturn(orderId, id);
  if (!row) throw new HttpError(404, 'Không tìm thấy yêu cầu trả hàng của đơn này.');
  return row;
}

export function listReturns(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    await requireOrder(db, session, id);
    return {
      returns: (await db.listReturns(id)).map(publicReturn),
      refunds: (await db.listOrderRefunds(id)).map(publicRefund),
    };
  });
}

export function requestReturn(session, orderId, input) {
  const id = requireUuid(orderId, 'order_id');
  const reportId = input?.inspection_report_id == null ? null : requireUuid(input.inspection_report_id, 'inspection_report_id');
  const index = input?.inspection_item_index ?? null;
  if ((reportId && (!Number.isInteger(index) || index < 0 || index > 199)) || (!reportId && index !== null)) {
    throw new HttpError(400, 'Cần chỉ số mục lỗi hợp lệ trong báo cáo kiểm hàng.');
  }
  const requestedItem = reportId && input?.order_item_id == null ? null : requireUuid(input?.order_item_id, 'order_item_id');
  return withCommerce(async (db) => {
    const order = await requireOrder(db, session, id);
    requireDelivery(order);
    const report = reportId ? await db.getInspection(id, reportId) : null;
    if (reportId && !report) throw new HttpError(404, 'Không tìm thấy báo cáo kiểm hàng của đơn này.');
    const issue = report?.checklist_items_json[index];
    if (report && (issue?.status !== 'issue' || (requestedItem && requestedItem !== issue.order_item_id))) {
      throw new HttpError(400, 'Mục báo cáo phải là mục lỗi của dòng hàng đang trả.');
    }
    const itemId = issue?.order_item_id ?? requestedItem;
    const quantity = input.quantity ?? issue?.quantity;
    const reason = optionalText(input.reason, 'reason', 1000) ??
      (issue ? [issue.issue_type, issue.note].filter(Boolean).join('. ').slice(0, 1000) : '');
    if (!reason || !Number.isSafeInteger(quantity) || quantity < 1) {
      throw new HttpError(400, 'Cần lý do và số lượng trả hàng hợp lệ.');
    }
    if (issue && quantity > issue.quantity) throw new HttpError(409, 'Số lượng trả vượt số lượng lỗi đã báo.');
    const item = (await db.getOrderItems(id)).find((line) => line.id === itemId);
    if (!item) throw new HttpError(400, 'Dòng hàng không thuộc đơn này.');
    const returns = (await db.listReturns(id)).filter((row) => row.status !== 'rejected');
    const duplicate = reportId && returns.find((row) =>
      row.inspection_report_id === reportId && row.inspection_item_index === index);
    if (duplicate) {
      if (duplicate.quantity !== quantity || duplicate.reason !== reason) {
        throw new HttpError(409, 'Mục lỗi này đã có yêu cầu trả hàng khác.');
      }
      return { return_request: publicReturn(duplicate), replayed: true };
    }
    const used = returns.filter((row) => row.order_item_id === itemId).reduce((sum, row) => sum + row.quantity, 0);
    if (quantity > item.quantity - used) throw new HttpError(409, 'Số lượng trả vượt phần còn lại của dòng hàng.');
    const row = await db.addReturn({
      order_id: id, order_item_id: itemId, cookie_session_id: session.cookieSessionId, user_id: session.userId,
      quantity, reason, inspection_report_id: reportId, inspection_item_index: index,
    });
    await db.addOrderEvent(id,'return:'+row.id,'return_requested','Đã nhận yêu cầu trả hàng của bạn, shop sẽ kiểm tra và phản hồi.');
    return { return_request: publicReturn(row), replayed: false };
  });
}

export function adminReturnList(session) {
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    return { returns: (await db.listReturns(null)).map(publicReturn) };
  });
}

export function reviewReturn(session, orderId, returnId, input) {
  const id = requireUuid(orderId, 'order_id');
  const requestId = requireUuid(returnId, 'return_id');
  const status = input?.status;
  if (!['approved', 'rejected'].includes(status)) throw new HttpError(400, 'status phải là approved hoặc rejected.');
  const note = optionalText(input.admin_note, 'admin_note', 1000);
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    await requireOrder(db, session, id, true);
    const row = await getReturn(db, id, requestId);
    if (row.status === status) return { return_request: publicReturn(row) };
    if (row.status !== 'requested') throw new HttpError(409, 'Yêu cầu đã được xử lý.');
    const updated=await db.setReturnStatus(row.id, status, note);
    await db.addOrderEvent(id,'return-'+status+':'+row.id,'return_'+status,
      status==='approved' ? 'Shop đã duyệt yêu cầu trả hàng.' : 'Shop đã phản hồi từ chối yêu cầu trả hàng.' + (note ? ' '+note : ''));
    return { return_request: publicReturn(updated) };
  });
}

function refundLimit(order, item, quantity) {
  if (Number(order.total_cny) === 0) return 0;
  return new Money(item.unit_price_cny).times(quantity).times(new Money(order.total_vnd).minus(order.additional_fee_vnd??0))
    .div(order.total_cny).floor().toNumber();
}

// A read-only snapshot for the Admin form. POST still rechecks every limit under the order lock.
export function refundOptions(session, orderId, returnId) {
  const id = requireUuid(orderId, 'order_id');
  const requestId = requireUuid(returnId, 'return_id');
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const order = await requireOrder(db, session, id, true);
    const request = await getReturn(db, id, requestId);
    const refunds = await db.listOrderRefunds(id);
    const blocked = (code, reason) => ({ return_request_id: requestId, maximum_amount_vnd: 0,
      options: [], blocked_code: code, blocked_reason: reason });
    if (request.status === 'refunded' || refunds.some((row) => row.return_request_id === requestId)) {
      return blocked('RETURN_ALREADY_REFUNDED', 'Yêu cầu này đã được hoàn tiền.');
    }
    if (request.status !== 'approved') return blocked('RETURN_NOT_APPROVED', 'Cần duyệt yêu cầu trả hàng trước.');
    const active = await db.activeIntent(id);
    if (active && (active.status === 'pending_verification' || await db.now() < active.expires_at)) {
      return blocked('TRANSFER_OPEN', 'Cần hủy hoặc đối soát lượt chuyển khoản đang mở trước khi hoàn tiền.');
    }
    const item = (await db.getOrderItems(id)).find((row) => row.id === request.order_item_id);
    const limit = item ? Math.min(refundLimit(order, item, request.quantity),
      Number(order.paid_amount_vnd) - Number(order.refunded_amount_vnd)) : 0;
    const options = [];
    for (const payment of await db.listOrderPayments(id)) {
      if (payment.status !== 'completed') continue;
      const paidBack = refunds.filter((row) => row.payment_id === payment.id)
        .reduce((sum, row) => sum + Number(row.amount_vnd), 0);
      const wallet = payment.method === 'wallet' ? await db.getUser(payment.user_id) : null;
      const walletRoom = payment.method === 'wallet'
        ? (wallet ? 999999999999999 - Number(wallet.wallet_balance) : 0) : 999999999999999;
      const maximum = Math.max(0, Math.min(limit, Number(payment.amount_vnd) - paidBack, walletRoom));
      if (maximum) options.push({ payment_id: payment.id, method: payment.method,
        reference_code: payment.reference_code, refundable_amount_vnd: maximum });
    }
    if (!options.length) return blocked('NO_REFUNDABLE_BALANCE', 'Không còn số tiền hợp lệ có thể hoàn cho yêu cầu này.');
    return { return_request_id: requestId, maximum_amount_vnd: Math.max(...options.map((row) => row.refundable_amount_vnd)),
      options, blocked_code: null, blocked_reason: null };
  });
}

export function refundReturn(session, orderId, returnId, input) {
  const id = requireUuid(orderId, 'order_id');
  const requestId = requireUuid(returnId, 'return_id');
  const paymentId = requireUuid(input?.payment_id, 'payment_id');
  const amount = paymentAmount(input?.amount_vnd);
  const reference = paymentReference(input?.reference_code);

  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const order = await requireOrder(db, session, id, true);
    const request = await getReturn(db, id, requestId);
    const refunds = await db.listOrderRefunds(id);
    const existing = refunds.find((row) => row.return_request_id === requestId);
    if (existing) {
      if (existing.reference_code !== reference || existing.payment_id !== paymentId || Number(existing.amount_vnd) !== amount) {
        throw new HttpError(409, 'Yêu cầu này đã được hoàn tiền.');
      }
      return { refund: publicRefund(existing), order: orderResponse(order), replayed: true };
    }
    if (request.status !== 'approved') throw new HttpError(409, 'Cần duyệt yêu cầu trả hàng trước khi hoàn tiền.');
    const payment = await db.getPaymentById(id, paymentId);
    if (payment?.status !== 'completed') throw new HttpError(409, 'Cần giao dịch đã thu tiền của đúng đơn.');
    if (payment.method !== 'wallet' && input.confirmed !== true) {
      throw new HttpError(400, 'Cần xác nhận đã thực hiện hoàn tiền ngoài hệ thống.');
    }
    if (await expireAwaitingTransfer(db, order)) {
      throw new HttpError(409, 'Cần xử lý lượt chuyển khoản đang mở trước khi hoàn tiền.');
    }

    const refunded = Number(order.refunded_amount_vnd);
    const refundedFromPayment = refunds.filter((row) => row.payment_id === paymentId)
      .reduce((sum, row) => sum + Number(row.amount_vnd), 0);
    const item = (await db.getOrderItems(id)).find((line) => line.id === request.order_item_id);
    if (!item || amount > refundLimit(order, item, request.quantity) ||
        amount > Number(order.paid_amount_vnd) - refunded ||
        amount > Number(payment.amount_vnd) - refundedFromPayment) {
      throw new HttpError(409, 'Số tiền vượt phần có thể hoàn của dòng hàng, đơn hoặc giao dịch gốc.');
    }

    const refund = await db.addRefund({
      return_request_id: requestId, order_id: id, payment_id: paymentId,
      amount_vnd: amount, method: payment.method, reference_code: reference, admin_user_id: session.userId,
    });
    if (!refund) throw new HttpError(409, 'reference_code đã được dùng cho một khoản hoàn khác.');
    if (payment.method === 'wallet' && !await db.creditWallet(payment.user_id, amount)) {
      throw new HttpError(409, 'Không thể ghi có vào ví của người đã thanh toán.');
    }
    await db.setReturnStatus(requestId, 'refunded');
    const updated = await db.setOrderRefunded(id, refunded + amount);
    await db.addOrderEvent(id,'refund:'+refund.id,'refund_completed',`Đã ghi nhận hoàn ${amount.toLocaleString('vi-VN')} VND qua kênh thanh toán gốc.`);
    return { refund: publicRefund({
      ...refund, inspection_report_id: request.inspection_report_id, inspection_item_index: request.inspection_item_index,
    }), order: orderResponse(updated), replayed: false };
  });
}
