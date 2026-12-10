import { Router } from 'express';

import { getOrders, postOrder } from '../controllers/orderController.js';

export const orderRoutes = Router();
orderRoutes.get('/', getOrders);
orderRoutes.post('/', postOrder);
