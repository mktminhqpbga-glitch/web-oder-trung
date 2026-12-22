import { ai, aiPreferences, publicAi, validateAi } from '../services/aiSettings.js';
import { testAi } from '../services/localizationAiService.js';
import { config } from '../config/env.js';
import { Router } from 'express';

import { sessionMiddleware } from '../middleware/session.js';
import { withCommerce } from '../services/commerceStore.js';
import { HttpError } from '../services/httpError.js';
import { optionalText, orderResponse, requireOrder, requireUuid } from '../services/orderService.js';
import { requireAdmin } from '../services/paymentConfigService.js';
import { expireAwaitingTransfer } from '../services/paymentLedger.js';
import { reconcileTransfer } from '../services/transferService.js';
import { reconcileOrder } from '../services/reconciliationService.js';
import { pagination } from '../services/pagination.js';

const contactDefaults = { name: '', phone: '', zalo: '', email: '' };

function adminRoute(handler) {
  return async (req, res) => {
    const result = await withCommerce(async (db) => {
      await requireAdmin(db, req.shopSession);
      return handler(db, req);
    });
    res.json(result);
  };
}

export const shopRoutes = Router();
shopRoutes.get('/shop-info', async (_req, res) => {
  const data = await withCommerce(async (db) => ({
    categories: (await db.categories()).filter((category) => category.is_active),
    contact: { ...contactDefaults, ...(await db.getPaymentConfig()).shop_contact },
  }));
  res.set('Cache-Control', 'no-store').json(data);
});

shopRoutes.get('/admin/shop-info', sessionMiddleware, adminRoute(async (db) => ({
  categories: await db.categories(),
  contact: { ...contactDefaults, ...(await db.getPaymentConfig()).shop_contact },
})));

shopRoutes.put('/admin/shop-info', sessionMiddleware, adminRoute(async (db, req) => {
  const contact = Object.fromEntries(Object.keys(contactDefaults).map((field) => [
    field, optionalText(req.body?.[field], field, 120) ?? '',
  ]));
  if (contact.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) {
    throw new HttpError(400, 'Địa chỉ email không hợp lệ.');
  }
  if ([contact.phone, contact.zalo].some((value) => value && !/^[+\d(). -]{8,25}$/.test(value))) {
    throw new HttpError(400, 'Số liên hệ hoặc Zalo không hợp lệ.');
  }
  const settings = await db.getPaymentConfig('write');
  await db.savePaymentConfig({ ...settings, shop_contact: contact });
  return { contact };
}));

function saveCategory(create) {
  return adminRoute(async (db, req) => {
    const slug = create ? req.body?.slug : req.params.slug;
    if (typeof slug !== 'string' || !/^[a-z][a-z0-9_]{1,39}$/.test(slug)) {
      throw new HttpError(400, 'Mã danh mục dùng chữ thường, số và dấu gạch dưới.');
    }
    const existing = create ? null : await db.getCategory(slug);
    if (!create && !existing) throw new HttpError(404, 'Không tìm thấy danh mục.');
    const name = req.body?.name === undefined ? existing?.name : optionalText(req.body.name, 'Tên danh mục', 80);
    const active = req.body?.is_active ?? existing?.is_active ?? true;
    if (!name || typeof active !== 'boolean' || (slug === 'general' && !active)) {
      throw new HttpError(400, 'Cần tên danh mục hợp lệ. Danh mục Tổng hợp phải được bật.');
    }
    const row = await db.saveCategory({ slug, name, is_active: active }, create);
    if (!row) throw new HttpError(409, 'Mã danh mục đã được sử dụng.');
    return { category: row };
  });
}

shopRoutes.post('/admin/categories', sessionMiddleware, saveCategory(true));
shopRoutes.patch('/admin/categories/:slug', sessionMiddleware, saveCategory(false));

shopRoutes.get('/admin/orders', sessionMiddleware, adminRoute(async (db, req) => {
  const offset = pagination(req.query.offset, 'offset', 0);
  const rows = await db.listAdminOrders(51, offset);
  return { orders: rows.slice(0, 50).map(orderResponse), has_more: rows.length > 50 };
}));

shopRoutes.get('/admin/orders/:id', sessionMiddleware, adminRoute(async (db, req) => {
  const id = requireUuid(req.params.id, 'order_id');
  let row = await requireOrder(db, req.shopSession, id, true);
  await expireAwaitingTransfer(db, row);
  row = await requireOrder(db, req.shopSession, id, true);
  const payments = (await db.listOrderPayments(id)).map(({ cookie_session_id: _cookie, ...payment }) => ({
    ...payment, amount_vnd: Number(payment.amount_vnd),
  }));
  return {
    order: orderResponse({ ...row, items: await db.getOrderItems(id) }),
    intents: await db.listIntents(id),
    payments,
  };
}));

shopRoutes.post('/admin/orders/:id/transfer-intents/:intentId/reconcile', sessionMiddleware, async (req, res) => {
  res.json(await reconcileTransfer(req.shopSession, req.params.id, req.params.intentId, req.body, undefined, true));
});

shopRoutes.get('/admin/orders/:id/reconciliation', sessionMiddleware, async (req, res) => {
  res.json(await reconcileOrder(req.shopSession, req.params.id));
});

shopRoutes.get('/admin/wallets/:id', sessionMiddleware, adminRoute(async (db, req) => {
  const user = await db.getUser(requireUuid(req.params.id, 'user_id'));
  if (user?.role !== 'customer') throw new HttpError(404, 'Không tìm thấy ví khách hàng.');
  return { balance: Number(user.wallet_balance), history: await db.walletHistory(user.id) };
}));

shopRoutes.get('/admin/ai', sessionMiddleware, adminRoute(async db => ({
  ...publicAi((await db.getPaymentConfig()).ai_translation !== false),
  shop_origin: config.shopPublicOrigin || '',
})));

shopRoutes.put('/admin/ai', sessionMiddleware, async (req, res) => {
  const next = await withCommerce(async db => {
    await requireAdmin(db, req.shopSession);
    if (typeof req.body?.enabled !== 'boolean') throw new HttpError(400, 'Cần chọn bật hoặc tắt dịch AI.');
    const settings = await db.getPaymentConfig('write');
    const validated = validateAi(req.body);
    await db.savePaymentConfig({ ...settings, ai_translation: req.body.enabled, ai_preferences: aiPreferences(validated) });
    return validated;
  });
  Object.assign(ai, next);
  res.json(publicAi(req.body.enabled));
});

shopRoutes.post('/admin/ai/test', sessionMiddleware, async (req, res) => {
  await withCommerce(db => requireAdmin(db, req.shopSession));
  if (!publicAi(true).configured) throw new HttpError(409, 'Chưa cấu hình AI. Cần địa chỉ, model và khóa.');
  try {
    await testAi();
    res.json({ ok: true });
  } catch {
    throw new HttpError(502, 'Không nhận được phản hồi hợp lệ từ API AI.');
  }
});
