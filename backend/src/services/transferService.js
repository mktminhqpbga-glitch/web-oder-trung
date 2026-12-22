import { verifyPaymentConfirmation } from '../middleware/session.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { orderResponse, requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import {
  checkPayable, completePending, expireAwaitingTransfer, insertPending,
  paymentAmount, paymentReference, remainingBalance,
} from './paymentLedger.js';
import { requireOrderRecipient } from './recipientService.js';
import { buildVietQr } from './vietQr.js';

const lifetimeMs = 12 * 60 * 60 * 1000;

function intentResponse(intent) {
  return { ...intent, amount_vnd: Number(intent.amount_vnd) };
}

async function ownedOrder(db, session, id, trusted = false) {
  const order = await db.getOrder(id, session, trusted);
  if (!order) throw new HttpError(404, 'Không tìm thấy đơn hàng.');
  return order;
}

async function existingIntent(db, orderId, intentId) {
  const intent = await db.getIntent(orderId, intentId);
  if (!intent) throw new HttpError(404, 'Không tìm thấy lượt chuyển khoản.');
  return intent;
}

function requireMethod(settings, method) {
  if (!settings[method]) throw new HttpError(409, 'Phương thức thanh toán này đang tắt.');
}

export function selectPayLater(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    let order = await ownedOrder(db, session, id);
    requireMethod(await db.getPaymentConfig('read'), 'pay_later');
    const active = await expireAwaitingTransfer(db, order);
    if (active) throw new HttpError(409, 'Cần xử lý lượt chuyển khoản đang mở trước khi đổi phương thức.');
    // Free orders still need a recipient and a selected fulfillment/payment mode.
    checkPayable(order, Number(order.total_vnd) === 0 ? 0 : 1);
    order = await requireOrderRecipient(db, order);
    return orderResponse(await db.setOrderPaymentMethod(order.id, 'pay_later'));
  });
}

export function startTransfer(session, orderId, input) {
  const id = requireUuid(orderId, 'order_id');
  const plan = input?.plan;
  if (plan !== undefined && (!['deposit', 'full'].includes(plan) || input.amount_vnd != null)) {
    throw new HttpError(400, 'Chọn trả đủ hoặc cọc 50%, không gửi kèm số tiền.');
  }
  const customAmount = input?.amount_vnd == null ? null : paymentAmount(input.amount_vnd);
  return withCommerce(async (db) => {
    let order = await ownedOrder(db, session, id);
    const settings = await db.getPaymentConfig('read');
    requireMethod(settings, 'bank_transfer');
    if (plan === 'deposit' && Number(order.paid_amount_vnd) !== 0) {
      throw new HttpError(409, 'Đơn đã trả một phần, hãy thanh toán số dư còn lại.');
    }
    const requestedAmount = plan === 'deposit' ? Math.ceil(Number(order.total_vnd) / 2)
      : plan === 'full' ? remainingBalance(order) : customAmount;
    if (plan && requestedAmount <= 0) throw new HttpError(409, 'Đơn không còn số dư cần trả.');
    const current = await expireAwaitingTransfer(db, order);
    if (current) {
      if (requestedAmount == null || Number(current.amount_vnd) === requestedAmount) {
        return { intent: intentResponse(current), replayed: true };
      }
      throw new HttpError(409, 'Đơn đã có lượt chuyển khoản khác đang mở.');
    }

    checkPayable(order, requestedAmount ?? 1);
    const amount = requestedAmount ?? remainingBalance(order);
    order = await requireOrderRecipient(db, order);
    const content = settings.transfer_content_template.replace('{order_code}', order.order_code);
    if (content.length > 25) {
      throw new HttpError(409, 'Nội dung vượt 25 ký tự VietQR. Hãy yêu cầu Admin rút ngắn mẫu.');
    }
    const bank = {
      bank_bin: settings.bank_bin,
      bank_name: settings.bank_name,
      account_number: settings.account_number,
      account_name: settings.account_name,
    };
    const createdAt = await db.now();
    const intent = await db.createIntent({
      order_id: id,
      order_code: order.order_code,
      amount_vnd: amount,
      transfer_content: content,
      qr_payload: buildVietQr({ bankBin: bank.bank_bin, accountNumber: bank.account_number, amount, content }),
      bank_info: bank,
      created_at: createdAt,
      expires_at: new Date(createdAt.getTime() + lifetimeMs),
    });
    await db.setOrderPaymentMethod(id, 'bank_transfer');
    await db.setOrderTransferStatus(id, intent.status);
    return { intent: intentResponse(intent), replayed: false };
  });
}

export function listTransfers(session, orderId) {
  const id = requireUuid(orderId, 'order_id');
  return withCommerce(async (db) => {
    const order = await ownedOrder(db, session, id);
    await expireAwaitingTransfer(db, order);
    return { intents: (await db.listIntents(id)).map(intentResponse) };
  });
}

export async function reportTransfer(session, orderId, intentId) {
  const id = requireUuid(orderId, 'order_id');
  const transferId = requireUuid(intentId, 'intent_id');
  const result = await withCommerce(async (db) => {
    const order = await ownedOrder(db, session, id);
    const intent = await existingIntent(db, id, transferId);
    if (['pending_verification', 'confirmed'].includes(intent.status)) {
      return { intent: intentResponse(intent), replayed: true };
    }
    if (intent.status === 'cancelled') throw new HttpError(409, 'Lượt chuyển khoản đã bị hủy.');
    const now = await db.now();
    if (intent.status === 'expired' || now >= intent.expires_at) {
      if (intent.status !== 'expired') {
        await db.setIntentStatus(transferId, 'expired');
        await db.setOrderTransferStatus(id, 'expired');
      }
      return null;
    }
    checkPayable(order, Number(intent.amount_vnd));
    const updated = await db.setIntentStatus(transferId, 'pending_verification', { reportedAt: now });
    await db.setOrderTransferStatus(id, updated.status);
    return { intent: intentResponse(updated), replayed: false };
  });
  if (!result) throw new HttpError(409, 'Lượt chuyển khoản đã hết hạn. Hãy tạo lượt mới.');
  return result;
}

export async function cancelTransfer(session, orderId, intentId) {
  const id = requireUuid(orderId, 'order_id');
  const transferId = requireUuid(intentId, 'intent_id');
  const result = await withCommerce(async (db) => {
    const order = await ownedOrder(db, session, id);
    await expireAwaitingTransfer(db, order);
    const intent = await existingIntent(db, id, transferId);
    if (intent.status === 'cancelled') return { intent: intentResponse(intent), replayed: true };
    if (intent.status === 'expired') return null;
    if (intent.status !== 'awaiting_transfer') {
      throw new HttpError(409, 'Chỉ có thể tự hủy lượt chưa báo chuyển khoản.');
    }
    const cancelled = await db.setIntentStatus(transferId, 'cancelled');
    await db.setOrderTransferStatus(id, cancelled.status);
    return { intent: intentResponse(cancelled), replayed: false };
  });
  if (!result) throw new HttpError(409, 'Lượt chuyển khoản đã hết hạn. Hãy tạo lượt mới.');
  return result;
}

export async function reconcileTransfer(session, orderId, intentId, input, proof, fromAdmin = false) {
  if (!fromAdmin) verifyPaymentConfirmation(proof);
  const id = requireUuid(orderId, 'order_id');
  const transferId = requireUuid(intentId, 'intent_id');
  const action = input?.action;
  if (!['confirm', 'cancel'].includes(action)) throw new HttpError(400, 'action phải là confirm hoặc cancel.');
  const reference = action === 'confirm' ? paymentReference(input.reference_code) : null;
  const receivedAmount = action === 'confirm' ? paymentAmount(input.amount_vnd) : null;
  const result = await withCommerce(async (db) => {
    if (fromAdmin) await requireAdmin(db, session);
    const order = await ownedOrder(db, session, id, true);
    await expireAwaitingTransfer(db, order);
    const intent = await existingIntent(db, id, transferId);
    if (receivedAmount != null && receivedAmount !== Number(intent.amount_vnd)) {
      throw new HttpError(409, 'Số tiền đối soát không khớp số tiền của lượt chuyển khoản.');
    }

    if (action === 'cancel' && intent.status === 'cancelled') {
      return { intent: intentResponse(intent), replayed: true };
    }
    if (action === 'confirm' && intent.status === 'confirmed') {
      const payment = await db.getPayment(reference);
      if (payment?.id !== intent.payment_id) throw new HttpError(409, 'Lượt này đã được đối soát bằng mã khác.');
      return { intent: intentResponse(intent), order: orderResponse(order), replayed: true };
    }
    if (intent.status === 'expired') return null;
    if (action === 'cancel' && ['awaiting_transfer', 'pending_verification'].includes(intent.status)) {
      const cancelled = await db.setIntentStatus(transferId, 'cancelled');
      await db.setOrderTransferStatus(id, cancelled.status);
      return { intent: intentResponse(cancelled), replayed: false };
    }
    if (intent.status !== 'pending_verification') {
      throw new HttpError(409, 'Chỉ đối soát tiền cho lượt đang chờ xác nhận.');
    }
    const amount = Number(intent.amount_vnd);
    checkPayable(order, amount);
    const pending = await insertPending(db, order, { method: 'bank_transfer', amount, reference });
    const { order: updated } = await completePending(db, order, pending);
    const confirmed = await db.setIntentStatus(transferId, 'confirmed', { paymentId: pending.id });
    await db.setOrderTransferStatus(id, confirmed.status);
    return {
      intent: intentResponse(confirmed),
      order: orderResponse({ ...updated, transfer_status: confirmed.status }),
      replayed: false,
    };
  });
  if (!result) throw new HttpError(409, 'Lượt chuyển khoản đã hết hạn.');
  return result;
}
