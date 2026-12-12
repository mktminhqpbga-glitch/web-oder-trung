import { Router } from 'express';

import { getOrders, postOrder, postPayment } from '../controllers/orderController.js';
import {
  activateWarranty, getPayments, getReturns, getWarranty, postInspection, postReturn, showInspection, showOrder,
} from '../controllers/afterSalesController.js';
import {
  getTransfers, postPaymentMethod, postTransfer, postTransferCancel, postTransferReconciliation, postTransferReport,
} from '../controllers/transferController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const orderRoutes = Router();
orderRoutes.use(sessionMiddleware);
orderRoutes.get('/', getOrders);
orderRoutes.post('/', postOrder);
orderRoutes.get('/inspection-qr/:token', showInspection);
orderRoutes.get('/:id', showOrder);
orderRoutes.get('/:id/payments', getPayments);
orderRoutes.post('/:id/payments', postPayment);
orderRoutes.get('/:id/inspection', showInspection);
orderRoutes.post('/:id/inspection', postInspection);
orderRoutes.get('/:id/warranty', getWarranty);
orderRoutes.post('/:id/warranty/activate', activateWarranty);
orderRoutes.get('/:id/returns', getReturns);
orderRoutes.post('/:id/returns', postReturn);
orderRoutes.post('/:id/payment-method', postPaymentMethod);
orderRoutes.get('/:id/transfer-intents', getTransfers);
orderRoutes.post('/:id/transfer-intents', postTransfer);
orderRoutes.post('/:id/transfer-intents/:intentId/report', postTransferReport);
orderRoutes.post('/:id/transfer-intents/:intentId/cancel', postTransferCancel);
orderRoutes.post('/:id/transfer-intents/:intentId/reconcile', postTransferReconciliation);
