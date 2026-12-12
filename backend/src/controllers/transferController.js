import { adminPaymentConfig, paymentOptions } from '../services/paymentConfigService.js';
import { readRecipient, saveRecipient } from '../services/recipientService.js';
import {
  cancelTransfer, listTransfers, reconcileTransfer, reportTransfer, selectPayLater, startTransfer,
} from '../services/transferService.js';
import { HttpError } from '../services/httpError.js';

export async function getRecipient(req, res) {
  res.json({ recipient: await readRecipient(req.shopSession) });
}

export async function putRecipient(req, res) {
  res.json({ recipient: await saveRecipient(req.shopSession, req.body) });
}

export async function getPaymentOptions(_req, res) {
  res.json(await paymentOptions());
}

export async function getAdminPaymentConfig(req, res) {
  res.json(await adminPaymentConfig(req.shopSession));
}

export async function putAdminPaymentConfig(req, res) {
  res.json(await adminPaymentConfig(req.shopSession, req.body ?? null));
}

export async function postTransfer(req, res) {
  const result = await startTransfer(req.shopSession, req.params.id, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}

export async function postPaymentMethod(req, res) {
  if (req.body?.method === 'bank_transfer') return postTransfer(req, res);
  if (req.body?.method !== 'pay_later') throw new HttpError(400, 'method phải là pay_later hoặc bank_transfer.');
  res.json({ order: await selectPayLater(req.shopSession, req.params.id) });
}

export async function getTransfers(req, res) {
  res.json(await listTransfers(req.shopSession, req.params.id));
}

export async function postTransferReport(req, res) {
  res.json(await reportTransfer(req.shopSession, req.params.id, req.params.intentId));
}

export async function postTransferCancel(req, res) {
  res.json(await cancelTransfer(req.shopSession, req.params.id, req.params.intentId));
}

export async function postTransferReconciliation(req, res) {
  res.json(await reconcileTransfer(
    req.shopSession, req.params.id, req.params.intentId, req.body, req.get('X-Payment-Confirmation'),
  ));
}
