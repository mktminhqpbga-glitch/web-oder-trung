import { Router } from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import {
  adminActivity,
  createQuote,
  customerActivity,
  quoteDecision,
} from '../controllers/operationsController.js';

export const operationsRoutes = Router();
operationsRoutes.use(sessionMiddleware);
operationsRoutes.get('/orders/:id/activity', customerActivity);
operationsRoutes.post('/orders/:id/charges/:quoteId', quoteDecision());
operationsRoutes.get('/admin/operations', adminActivity);
operationsRoutes.get('/admin/orders/:id/activity', adminActivity);
operationsRoutes.post('/admin/orders/:id/charges', createQuote);
operationsRoutes.post('/admin/orders/:id/charges/:quoteId', quoteDecision(true));
