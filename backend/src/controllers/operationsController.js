import {
  adminOperations,
  decideCharges,
  orderActivity,
  proposeCharges,
} from '../services/operationsService.js';

export async function customerActivity(req, res) {
  res.json(await orderActivity(req.shopSession, req.params.id, req.query));
}
export async function adminActivity(req, res) {
  res.json(await adminOperations(req.shopSession, req.params.id));
}
export async function createQuote(req, res) {
  const result = await proposeCharges(req.shopSession, req.params.id, req.body);
  res.status(result.replayed ? 200 : 201).json(result);
}
export const quoteDecision =
  (admin = false) =>
  async (req, res) => {
    res.json(
      await decideCharges(req.shopSession, req.params.id, req.params.quoteId, req.body?.action, admin),
    );
  };
