import { createHash } from 'node:crypto';
import { normalizeRecipient } from './recipientService.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';
import { mergeGuestChat } from './supportChatStore.js';
import {
  checkRequestedUser,
  maxOrderItems,
  maxQuantity,
  normalizeItem,
  placeOrder,
  orderResponse,
  priceItems,
  requireUuid,
  snapshotPrices,
} from './orderService.js';

// Compare the exact lines and pricing settings seen in the storefront under the cart lock.
function checkoutRevision(cart, items, totals = priceItems(items)) {
  const lines = items.map(item => [item.id, item.product_id, item.sku_name, item.quantity,
    Number(item.unit_price_cny), item.note]);
  return createHash('sha256').update(JSON.stringify([cart.id, lines, totals])).digest('hex');
}

function cartResponse(cart, items) {
  const totals = priceItems(items);
  return {
    checkout_revision: cart ? checkoutRevision(cart, items, totals) : null,
    id: cart?.id ?? null,
    user_id: cart?.user_id ?? null,
    status: cart?.status ?? 'active',
    updated_at: cart?.updated_at ?? null,
    items: items.map((item) => ({ ...item, unit_price_cny: Number(item.unit_price_cny) })),
    ...totals,
  };
}

function key({ product_id, sku_name }) {
  return JSON.stringify([product_id, sku_name || null]);
}

export function getCart(session) {
  return withCommerce(async (db) => {
    await db.lockCarts([session]);
    const cart = await db.getCart(session);
    return cartResponse(cart, cart ? await db.listCartItems(cart.id) : []);
  });
}

export function saveItem(session, input) {
  checkRequestedUser(session, input?.user_id);
  if (input?.increment !== undefined && typeof input.increment !== 'boolean') {
    throw new HttpError(400, 'increment phải là boolean.');
  }
  const item = normalizeItem(input);
  return withCommerce(async (db) => {
    await db.lockCarts([session]);
    const current = await db.getCart(session);
    const cart = current ?? (await db.createCart(session));
    const items = await db.listCartItems(cart.id);
    const previous = items.find((line) => key(line) === key(item));
    if (!previous && items.length >= maxOrderItems) {
      throw new HttpError(400, 'Một giỏ chỉ chứa tối đa 100 dòng sản phẩm.');
    }
    if (previous && !Object.hasOwn(input, 'note')) item.note = previous.note;
    if (previous && input.increment) {
      item.quantity += previous.quantity;
      if (item.quantity > maxQuantity) throw new HttpError(409, 'Tổng số lượng vượt giới hạn.');
    }
    const [priced] = await snapshotPrices(db, [item], session);
    await db.saveCartItem(cart.id, priced);
    const updated = await db.setCartStatus(cart.id, 'active');
    return cartResponse(updated, await db.listCartItems(cart.id));
  });
}

export function removeItem(session, itemId) {
  const id = requireUuid(itemId, 'itemId');
  return withCommerce(async (db) => {
    await db.lockCarts([session]);
    const cart = await db.getCart(session);
    if (!cart || !(await db.deleteCartItem(cart.id, id))) {
      throw new HttpError(404, 'Không tìm thấy món trong giỏ hiện tại.');
    }
    const updated = await db.setCartStatus(cart.id, 'active');
    return cartResponse(updated, await db.listCartItems(cart.id));
  });
}

export function patchItem(session, itemId, input) {
  const id = requireUuid(itemId, 'itemId');
  if (!input || (!Object.hasOwn(input, 'quantity') && !Object.hasOwn(input, 'note'))) {
    throw new HttpError(400, 'Cần quantity hoặc note để cập nhật.');
  }
  return withCommerce(async (db) => {
    await db.lockCarts([session]);
    const cart = await db.getCart(session);
    const current = cart && (await db.listCartItems(cart.id)).find((line) => line.id === id);
    if (!current) throw new HttpError(404, 'Không tìm thấy món trong giỏ hiện tại.');
    const item = normalizeItem({
      ...current,
      quantity: Object.hasOwn(input, 'quantity') ? input.quantity : current.quantity,
      note: Object.hasOwn(input, 'note') ? input.note : current.note,
    });
    const [updated] = await snapshotPrices(db, [item], session);
    await db.saveCartItem(cart.id, updated);
    return cartResponse(await db.setCartStatus(cart.id, 'active'), await db.listCartItems(cart.id));
  });
}

export function mergeCart(session, userId) {
  return withCommerce((db) => mergeCartInTransaction(db, session, userId));
}

export async function mergeCartInTransaction(db, session, userId, claimOrders = false) {
  const guest = { ...session, userId: null };
  const account = { ...session, userId };
  await db.lockCarts([guest, account]);
  if (!(await db.getUser(userId))) throw new HttpError(404, 'Không tìm thấy người dùng.');
  await db.moveProductGrants(guest, account);
  await mergeGuestChat(db, guest, account);
  if (claimOrders) await db.claimGuestOrders(guest, account);

  const source = await db.getCart(guest);
  if (!source) {
    const existing = await db.getCart(account);
    return cartResponse(existing, existing ? await db.listCartItems(existing.id) : []);
  }
  const target = (await db.getCart(account)) ?? (await db.createCart(account));
  const items = new Map((await db.listCartItems(target.id)).map((item) => [key(item), item]));

  for (const guestItem of await db.listCartItems(source.id)) {
    const id = key(guestItem);
    const previous = items.get(id);
    const quantity = guestItem.quantity + (previous?.quantity ?? 0);
    if (quantity > maxQuantity) throw new HttpError(409, 'Số lượng sau khi gộp giỏ vượt giới hạn.');
    items.set(id, { ...guestItem, quantity, note: previous?.note ?? guestItem.note });
  }
  if (items.size > maxOrderItems) throw new HttpError(409, 'Giỏ sau khi gộp vượt 100 dòng sản phẩm.');
  const combined = [...items.values()];
  const priced = combined.length ? await snapshotPrices(db, combined) : [];
  priceItems(priced);
  for (const item of priced) await db.saveCartItem(target.id, item);
  await db.setCartStatus(source.id, 'merged');
  const updated = await db.setCartStatus(target.id, 'active');
  return cartResponse(updated, await db.listCartItems(target.id));
}

export function checkout(session, input) {
  checkRequestedUser(session, input?.user_id);
  const expectedCart = input?.cart_id == null ? null : requireUuid(input.cart_id, 'cart_id');
  return withCommerce(async (db) => {
    const targetId = expectedCart ?? (await db.getCart(session))?.id;
    if (!targetId) throw new HttpError(409, 'Giỏ hiện tại không còn khả dụng để chốt đơn.');
    await db.lockCarts([session]);
    const cart = await db.getCart(session);
    if (cart?.id !== targetId) {
      const existing = await db.getOrderByCart(session, targetId);
      if (existing) return { ...orderResponse(existing), replayed: true };
      throw new HttpError(409, 'Giỏ hiện tại không còn khả dụng để chốt đơn.');
    }
    const items = await db.listCartItems(cart.id);
    if (!items.length) throw new HttpError(409, 'Giỏ hàng đang trống.');
    const recipient = input?.recipient === undefined ? null : normalizeRecipient(input.recipient);
    const order = await placeOrder(db, session, items, cart.id, lines => {
      if (input?.checkout_revision !== undefined && input.checkout_revision !== checkoutRevision(cart, lines)) {
        throw new HttpError(409, 'Giỏ hàng, giá hoặc phí đã thay đổi. Hãy kiểm tra lại trước khi chốt đơn.');
      }
    });
    if (recipient) {
      await db.saveRecipient(session, recipient);
      await db.snapshotRecipient(order.id, recipient);
      Object.assign(order, recipient);
    }
    await db.setCartStatus(cart.id, 'checked_out');
    return { ...order, replayed: false };
  });
}
