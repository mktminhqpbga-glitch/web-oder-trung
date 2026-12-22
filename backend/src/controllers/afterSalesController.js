import {
  adminInspections, orderDetail, readInspection, readWarranty, submitInspection, updateFulfillment,
} from '../services/orderTrackingService.js';
import { adminConfirmPayment, listPayments } from '../services/paymentService.js';
import { adminReturnList, listReturns, refundOptions, refundReturn, requestReturn, reviewReturn } from '../services/returnService.js';

export async function showOrder(req, res) {
  res.json(await orderDetail(req.shopSession, req.params.id));
}

export async function patchFulfillment(req, res) {
  res.json(await updateFulfillment(req.shopSession, req.params.id, req.body?.fulfillment_status));
}

export async function showInspection(req, res) {
  if (req.params.token && /^[0-9a-f-]{36}$/i.test(req.params.token) &&
      req.get('Accept')?.includes('text/html')) {
    return res.redirect('/#orders?qr=' + encodeURIComponent(req.params.token));
  }
  res.json(await readInspection(req.shopSession, { orderId: req.params.id, qrToken: req.params.token }));
}

export async function postInspection(req, res) {
  res.status(201).json(await submitInspection(req.shopSession, req.params.id, req.body));
}

export async function getWarranty(req, res) {
  res.json(await readWarranty(req.shopSession, req.params.id));
}

export async function activateWarranty(req, res) {
  res.json(await readWarranty(req.shopSession, req.params.id, true));
}

export async function showAdminInspections(req, res) {
  res.json(await adminInspections(req.shopSession));
}

export async function patchInspectionReview(req, res) {
  res.json(await adminInspections(req.shopSession, req.params.reportId, req.body?.admin_note));
}

export async function getPayments(req, res) {
  res.json(await listPayments(req.shopSession, req.params.id));
}

export async function confirmPayment(req, res) {
  res.json(await adminConfirmPayment(req.shopSession, req.params.id, req.params.paymentId, req.body));
}

export async function getReturns(req, res) {
  res.json(await listReturns(req.shopSession, req.params.id));
}

export async function postReturn(req, res) {
  const result = await requestReturn(req.shopSession, req.params.id, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}

export async function getAdminReturns(req, res) {
  res.json(await adminReturnList(req.shopSession));
}

export async function patchReturn(req, res) {
  res.json(await reviewReturn(req.shopSession, req.params.id, req.params.returnId, req.body));
}

export async function postRefund(req, res) {
  const result = await refundReturn(req.shopSession, req.params.id, req.params.returnId, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}

export async function getRefundOptions(req, res) {
  res.json(await refundOptions(req.shopSession, req.params.id, req.params.returnId));
}
