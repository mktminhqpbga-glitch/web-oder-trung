import Decimal from 'decimal.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { requireAdmin } from './paymentConfigService.js';
import { requireOrder, requireUuid, optionalText, orderResponse } from './orderService.js';
import { expireAwaitingTransfer, paymentReference } from './paymentLedger.js';
import { pagination } from './pagination.js';

const Money = Decimal.clone({ precision: 40 });
const fields = ['weight_kg', 'domestic_shipping_cny', 'rate_per_kg_vnd', 'other_fee_vnd'];

function feeValue(value, field, places, max) {
  if ((typeof value !== 'number' && typeof value !== 'string') || !/^\d+(\.\d+)?$/.test(String(value)))
    throw new HttpError(400, `${field} phải là số không âm.`);
  const number = new Money(value);
  if (!number.isFinite() || number.decimalPlaces() > places || number.gt(max))
    throw new HttpError(400, `${field} vượt giới hạn hoặc sai độ chính xác.`);
  return number.toNumber();
}

function publicQuote({ admin_user_id: _admin, ...row }) {
  return {
    ...row,
    ...Object.fromEntries([...fields, 'exchange_rate', 'amount_vnd'].map((key) => [key, Number(row[key])])),
  };
}

function canChangeFees(order) {
  if (!['pending', 'ordered', 'shipping'].includes(order.status) || Number(order.refunded_amount_vnd) > 0) {
    throw new HttpError(409, 'Chỉ báo phí cho đơn chưa giao/hủy và chưa hoàn tiền.');
  }
}

export function orderActivity(session, orderId, query = {}) {
  const id = requireUuid(orderId, 'order_id');
  const offset = pagination(query.offset, 'offset', 0);
  return withCommerce(async (db) => {
    await requireOrder(db, session, id);
    return {
      events: await db.listOrderEvents(id, offset),
      quotes: (await db.listQuotes(id)).map(publicQuote),
      offset,
      server_time: await db.now(),
    };
  });
}

export function proposeCharges(session, orderId, input) {
  const id = requireUuid(orderId, 'order_id');
  const reference = paymentReference(input?.reference_code);
  const reason = optionalText(input?.reason, 'reason', 1000);
  if (!reason) throw new HttpError(400, 'Cần lý do báo phí.');
  const values = {
    weight_kg: feeValue(input?.weight_kg ?? 0, 'weight_kg', 3, '999999999.999'),
    domestic_shipping_cny: feeValue(
      input?.domestic_shipping_cny ?? 0,
      'domestic_shipping_cny',
      2,
      '9999999999999.99',
    ),
    rate_per_kg_vnd: feeValue(input?.rate_per_kg_vnd ?? 0, 'rate_per_kg_vnd', 0, '999999999999999'),
    other_fee_vnd: feeValue(input?.other_fee_vnd ?? 0, 'other_fee_vnd', 0, '999999999999999'),
  };
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const order = await requireOrder(db, session, id, true);
    const quotes = await db.listQuotes(id);
    const previous = quotes.find((row) => row.reference_code === reference);
    if (previous) {
      if (previous.reason !== reason || fields.some((key) => Number(previous[key]) !== values[key]))
        throw new HttpError(409, 'Mã báo phí đã dùng cho nội dung khác.');
      return { quote: publicQuote(previous), replayed: true };
    }
    canChangeFees(order);
    if (quotes.some((row) => row.status === 'proposed'))
      throw new HttpError(409, 'Đơn đã có báo phí chờ khách xác nhận.');
    const amount = new Money(values.domestic_shipping_cny)
      .times(order.exchange_rate)
      .toDecimalPlaces(0)
      .plus(new Money(values.weight_kg).times(values.rate_per_kg_vnd).toDecimalPlaces(0))
      .plus(values.other_fee_vnd);
    if (amount.lte(0) || amount.plus(order.total_vnd).gt('999999999999999'))
      throw new HttpError(400, 'Tổng phí phải dương và trong phạm vi lưu trữ.');
    const quote = await db.addQuote({
      ...values,
      order_id: id,
      reference_code: reference,
      reason,
      exchange_rate: order.exchange_rate,
      amount_vnd: amount.toNumber(),
      admin_user_id: session.userId,
    });
    await db.addOrderEvent(
      id,
      'quote:' + quote.id,
      'quote_proposed',
      'Shop đã gửi báo phí vận chuyển/phát sinh để bạn kiểm tra và xác nhận.',
    );
    return { quote: publicQuote(quote), replayed: false };
  });
}

export function decideCharges(session, orderId, quoteId, action, admin = false) {
  const id = requireUuid(orderId, 'order_id'),
    qid = requireUuid(quoteId, 'quote_id');
  if (!['accept', 'cancel'].includes(action) || (admin && action === 'accept'))
    throw new HttpError(400, 'Thao tác báo phí không hợp lệ.');
  return withCommerce(async (db) => {
    if (admin) await requireAdmin(db, session);
    const order = await requireOrder(db, session, id, admin);
    const quote = (await db.listQuotes(id)).find((row) => row.id === qid);
    if (!quote) throw new HttpError(404, 'Không tìm thấy báo phí.');
    const status = action === 'accept' ? 'accepted' : 'cancelled';
    if (quote.status === status)
      return { quote: publicQuote(quote), order: orderResponse(order), replayed: true };
    if (quote.status !== 'proposed') throw new HttpError(409, 'Báo phí đã được xử lý, không thể sửa lại.');
    let updated = order;
    if (action === 'accept') {
      canChangeFees(order);
      if (await expireAwaitingTransfer(db, order))
        throw new HttpError(409, 'Hãy hủy hoặc đối soát lượt chuyển khoản đang mở trước khi xác nhận phí.');
      if (new Money(order.total_vnd).plus(quote.amount_vnd).gt('999999999999999'))
        throw new HttpError(409, 'Tổng đơn vượt phạm vi lưu trữ.');
      updated = await db.addOrderFees(id, Number(quote.amount_vnd));
    }
    const result = await db.setQuoteStatus(qid, status);
    await db.addOrderEvent(
      id,
      `quote-${status}:${qid}`,
      'quote_' + status,
      action === 'accept'
        ? 'Khách đã xác nhận báo phí. Tổng đơn đã được cập nhật minh bạch.'
        : 'Báo phí đã được hủy, tổng đơn giữ nguyên.',
    );
    return { quote: publicQuote(result), order: orderResponse(updated), replayed: false };
  });
}

export function adminOperations(session, orderId) {
  const id = orderId == null ? null : requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    if (!id) return { ...(await db.operationsSummary()), server_time: await db.now() };
    await requireOrder(db, session, id, true);
    return { events: await db.listOrderEvents(id, 0), quotes: (await db.listQuotes(id)).map(publicQuote) };
  });
}
