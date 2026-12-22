import { Router } from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import { requireAdmin } from '../services/paymentConfigService.js';
import { withCommerce } from '../services/commerceStore.js';
import { updater } from '../services/updates.js';

const updates = updater(process.env);
export const updateRoutes = Router();
updateRoutes.use(sessionMiddleware, async (req,res,next) => {
  await withCommerce(db => requireAdmin(db,req.shopSession));
  res.set('Cache-Control','no-store');
  next();
});
updateRoutes.get('/', (_req,res) => res.json(updates.info));
updateRoutes.get('/check', async (_req,res) => res.json(await updates.check()));
updateRoutes.post('/', async (req,res) => {
  if (!req.is('application/json') || req.get('Sec-Fetch-Site') !== 'same-origin')
    return res.status(403).json({error:'Chỉ cho phép thao tác từ trang quản trị cùng nguồn.'});
  res.status(202).json(await updates.apply(req.body ?? {}));
});
