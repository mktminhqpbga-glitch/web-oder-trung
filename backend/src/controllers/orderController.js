import { createOrder, listOrders } from '../services/orderService.js';
import { recordPayment } from '../services/paymentService.js';

export async function postOrder(req, res) {
  res.status(201).json(await createOrder(req.shopSession, req.body));
}

export async function getOrders(req, res) {
  res.json(await listOrders(req.shopSession));
}

export async function postPayment(req, res) {
  const result = await recordPayment(
    req.shopSession, req.params.id, req.body, req.get('X-Payment-Confirmation'),
  );
  const confirmedExternally = req.body.confirmed === true && req.body.method !== 'wallet';
  res.status(result.replayed || confirmedExternally ? 200 : 201).json(result);
}
