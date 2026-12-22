import Decimal from 'decimal.js';

import { withCommerce } from './commerceStore.js';
import { requireOrder, requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import { expireAwaitingTransfer } from './paymentLedger.js';
import { warrantyDurationMs } from './warranty.js';

const Money = Decimal.clone({ precision: 40 });

// Read-only comparison: findings never create receipts, refunds or wallet adjustments.
export function inspectOrderLedger(order, items, payments, refunds, returns, intents, quotes=[]) {
  const issues = [];
  const flag = (code, detail) => issues.push({ code, detail });
  const monetaryValues = [order.total_cny, order.exchange_rate, order.service_fee, order.total_vnd,
    order.paid_amount_vnd, order.refunded_amount_vnd, ...items.map((row) => row.unit_price_cny),
    ...payments.map((row) => row.amount_vnd), ...refunds.map((row) => row.amount_vnd), order.additional_fee_vnd??0];
  if (monetaryValues.some((value) => {
    try { return value == null || !new Money(value).isFinite() || new Money(value).isNegative(); }
    catch { return true; }
  })) {
    return { consistent: false, totals: null, issues: [{ code: 'INVALID_MONEY', detail: 'Dữ liệu tiền không hợp lệ.' }] };
  }

  const sum = (rows, field) => rows.reduce((value, row) => value.plus(row[field]), new Money(0));
  const cny = items.reduce((value, row) => value.plus(new Money(row.unit_price_cny).times(row.quantity)), new Money(0));
  const baseVnd = cny.times(order.exchange_rate).toDecimalPlaces(0).plus(order.service_fee);
  const extra = new Money(order.additional_fee_vnd??0);
  const expectedVnd = baseVnd.plus(extra);
  if (!sum(quotes.filter((row) => row.status==='accepted'),'amount_vnd').eq(extra)) flag('ADDITIONAL_FEES_MISMATCH','Phí phát sinh khác tổng báo phí khách đã xác nhận.');
  const collected = sum(payments.filter((row) => row.status === 'completed'), 'amount_vnd');
  const refunded = sum(refunds, 'amount_vnd');
  if (!items.length) flag('EMPTY_ORDER', 'Đơn không có dòng hàng.');
  if (!cny.eq(order.total_cny)) flag('CNY_SNAPSHOT_MISMATCH', 'Tổng CNY khác tổng các dòng hàng đã chốt.');
  if (!expectedVnd.eq(order.total_vnd)) flag('VND_SNAPSHOT_MISMATCH', 'Tổng VND khác tỷ giá và phí đã chốt.');
  if (!collected.eq(order.paid_amount_vnd)) flag('COLLECTED_MISMATCH', 'Tiền thực thu khác tổng giao dịch completed.');
  if (!refunded.eq(order.refunded_amount_vnd)) flag('REFUNDED_MISMATCH', 'Tiền đã hoàn khác tổng sổ hoàn tiền.');
  if (collected.gt(order.total_vnd) || refunded.gt(collected)) flag('ORDER_MONEY_LIMIT', 'Tiền thu/hoàn vượt giới hạn đơn.');
  const expectedStatus = refunded.gt(0) && refunded.eq(collected) ? 'refunded'
    : collected.eq(order.total_vnd) ? 'paid' : collected.isZero() ? 'unpaid' : 'partial';
  if (order.payment_status !== expectedStatus) flag('PAYMENT_STATUS_MISMATCH', 'Trạng thái thanh toán khác số tiền trong sổ.');

  const byPayment = new Map(payments.map((row) => [row.id, row]));
  const byReturn = new Map(returns.map((row) => [row.id, row]));
  for (const payment of payments) {
    const paidBack = sum(refunds.filter((row) => row.payment_id === payment.id), 'amount_vnd');
    if (paidBack.gt(payment.amount_vnd)) flag('PAYMENT_REFUND_LIMIT', payment.id);
    if (payment.method === 'wallet' && !payment.user_id) flag('WALLET_OWNER_MISSING', payment.id);
  }
  for (const refund of refunds) {
    const payment = byPayment.get(refund.payment_id);
    const request = byReturn.get(refund.return_request_id);
    if (!payment || payment.status !== 'completed' || payment.method !== refund.method) flag('REFUND_PAYMENT_MISMATCH', refund.id);
    if (!request || request.status !== 'refunded') flag('REFUND_RETURN_MISMATCH', refund.id);
    const item = items.find((row) => row.id === request?.order_item_id);
    const limit = item && cny.gt(0) ? new Money(item.unit_price_cny).times(request.quantity)
      .times(new Money(order.total_vnd).minus(extra)).div(cny).floor() : new Money(0);
    if (new Money(refund.amount_vnd).gt(limit)) flag('REFUND_ITEM_LIMIT', refund.id);
  }
  for (const request of returns) {
    if (request.status === 'refunded' && !refunds.some((row) => row.return_request_id === request.id)) {
      flag('RETURN_REFUND_MISSING', request.id);
    }
  }
  for (const item of items) {
    const quantity = returns.filter((row) => row.order_item_id === item.id && row.status !== 'rejected')
      .reduce((value, row) => value + row.quantity, 0);
    if (quantity > item.quantity) flag('RETURN_QUANTITY_LIMIT', item.id);
  }
  const active = intents.filter((row) => ['awaiting_transfer', 'pending_verification'].includes(row.status));
  if (active.length > 1 || active.some((row) => new Money(row.amount_vnd).gt(new Money(order.total_vnd).minus(collected)) ||
      order.status === 'cancelled' || refunded.gt(0))) flag('TRANSFER_RESERVATION_MISMATCH', 'Lượt chuyển khoản không khớp số tiền còn thiếu.');
  for (const intent of intents.filter((row) => row.status === 'confirmed')) {
    const payment = byPayment.get(intent.payment_id);
    if (!payment || payment.status !== 'completed' || payment.method !== 'bank_transfer' ||
        !new Money(payment.amount_vnd).eq(intent.amount_vnd)) flag('TRANSFER_RECEIPT_MISMATCH', intent.id);
  }
  if (order.warranty_started_at && new Date(order.warranty_expires_at) - new Date(order.warranty_started_at) !== warrantyDurationMs) {
    flag('WARRANTY_PERIOD_MISMATCH', 'Mốc bảo hành không đủ 360 giờ.');
  }
  return {
    consistent: issues.length === 0,
    totals: { total_cny: cny.toNumber(), total_vnd: expectedVnd.toNumber(), collected_vnd: collected.toNumber(),
      refunded_vnd: refunded.toNumber(), net_collected_vnd: collected.minus(refunded).toNumber(),
      ...(extra.gt(0) && {base_total_vnd:baseVnd.toNumber(),additional_fee_vnd:extra.toNumber()}) },
    issues,
  };
}

export function reconcileOrder(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    let order = await requireOrder(db, session, id, true);
    await expireAwaitingTransfer(db, order);
    order = await requireOrder(db, session, id, true);
    // One transaction uses one pg connection; query it sequentially.
    const items = await db.getOrderItems(id);
    const payments = await db.listOrderPayments(id);
    const refunds = await db.listOrderRefunds(id);
    const returns = await db.listReturns(id);
    const intents = await db.listIntents(id);
    const quotes = await db.listQuotes(id);
    return { order_id: id, order_code: order.order_code, checked_at: await db.now(),
      ...inspectOrderLedger(order, items, payments, refunds, returns, intents, quotes) };
  });
}
