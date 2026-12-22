import { accountLinkChallenge, setSessionCookie, verifyAccountLink } from '../middleware/session.js';
import { checkout, getCart, mergeCart, patchItem, removeItem, saveItem } from '../services/cartService.js';
import { withCommerce } from '../services/commerceStore.js';

export async function showCart(req, res) {
  res.json(await getCart(req.shopSession));
}

export async function postCartItem(req, res) {
  res.json(await saveItem(req.shopSession, req.body));
}

export async function deleteCartItem(req, res) {
  res.json(await removeItem(req.shopSession, req.params.itemId));
}

export async function patchCartItem(req, res) {
  res.json(await patchItem(req.shopSession, req.params.itemId, req.body));
}

export async function postCheckout(req, res) {
  const order = await checkout(req.shopSession, req.body);
  res.status(order.replayed ? 200 : 201).json(order);
}

export async function showSession(req, res) {
  const id = req.shopSession.userId;
  const user = id ? await withCommerce((db) => db.getUser(id)) : null;
  res.json({
    user_id: id,
    role: user?.role ?? null,
    name: user?.name ?? null,
    email: user?.email ?? null,
    wallet_balance_vnd: user ? Number(user.wallet_balance) : null,
    link_challenge: accountLinkChallenge(req.shopSession),
  });
}

export async function linkSession(req, res) {
  const userId = verifyAccountLink(req.shopSession, req.body);
  const cart = await mergeCart(req.shopSession, userId);
  setSessionCookie(res, { ...req.shopSession, userId });
  res.json({ user_id: userId, cart });
}
