import { createOrder, listOrders } from '../services/orderService.js';

export async function postOrder(req, res) {
  res.status(201).json(await createOrder(req.body));
}

export async function getOrders(_req, res) {
  res.json(await listOrders());
}
