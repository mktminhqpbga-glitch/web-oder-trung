import { Router } from 'express';

import {
  getAdminPaymentConfig, getPaymentOptions, getRecipient, putAdminPaymentConfig, putRecipient,
} from '../controllers/transferController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const checkoutPaymentRoutes = Router();
checkoutPaymentRoutes.get('/recipient', sessionMiddleware, getRecipient);
checkoutPaymentRoutes.put('/recipient', sessionMiddleware, putRecipient);
checkoutPaymentRoutes.get('/payment-options', getPaymentOptions);
checkoutPaymentRoutes.get('/admin/payment-config', sessionMiddleware, getAdminPaymentConfig);
checkoutPaymentRoutes.put('/admin/payment-config', sessionMiddleware, putAdminPaymentConfig);
