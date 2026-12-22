import { Router } from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import { updateAction } from '../controllers/systemUpdateController.js';

export const systemUpdateRoutes = Router();
systemUpdateRoutes.use(sessionMiddleware);
systemUpdateRoutes.get('/admin/system-update', updateAction('status'));
systemUpdateRoutes.post('/admin/system-update/check', updateAction('check'));
systemUpdateRoutes.post('/admin/system-update/apply', updateAction('apply'));
