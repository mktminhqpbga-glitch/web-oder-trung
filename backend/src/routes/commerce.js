import { Router } from 'express';

import {
  deleteCartItem, linkSession, patchCartItem, postCartItem, postCheckout, showCart, showSession,
} from '../controllers/commerceController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const commerceRoutes = Router();
commerceRoutes.get('/cart', sessionMiddleware, showCart);
commerceRoutes.post('/cart/items', sessionMiddleware, postCartItem);
commerceRoutes.patch('/cart/items/:itemId', sessionMiddleware, patchCartItem);
commerceRoutes.delete('/cart/items/:itemId', sessionMiddleware, deleteCartItem);
commerceRoutes.post('/checkout', sessionMiddleware, postCheckout);
commerceRoutes.get('/session', sessionMiddleware, showSession);
commerceRoutes.post('/session/link', sessionMiddleware, linkSession);
