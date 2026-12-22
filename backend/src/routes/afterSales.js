import { Router } from 'express';

import {
  confirmPayment, getAdminReturns, getRefundOptions, patchFulfillment, patchInspectionReview, patchReturn, postRefund, showAdminInspections,
} from '../controllers/afterSalesController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const adminAfterSalesRoutes = Router();
adminAfterSalesRoutes.patch('/orders/:id/fulfillment', sessionMiddleware, patchFulfillment);
adminAfterSalesRoutes.get('/inspections', sessionMiddleware, showAdminInspections);
adminAfterSalesRoutes.patch('/inspections/:reportId', sessionMiddleware, patchInspectionReview);
adminAfterSalesRoutes.post('/orders/:id/payments/:paymentId/confirm', sessionMiddleware, confirmPayment);
adminAfterSalesRoutes.get('/returns', sessionMiddleware, getAdminReturns);
adminAfterSalesRoutes.patch('/orders/:id/returns/:returnId', sessionMiddleware, patchReturn);
adminAfterSalesRoutes.post('/orders/:id/returns/:returnId/refunds', sessionMiddleware, postRefund);
adminAfterSalesRoutes.get('/orders/:id/returns/:returnId/refund-options', sessionMiddleware, getRefundOptions);
