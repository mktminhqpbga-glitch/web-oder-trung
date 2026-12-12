import { Router } from 'express';

import {
  getAdminProductConfig, getProduct, getProductOptions, listAdminCatalog, listCatalog,
  patchProduct, postAdminImport, postCrawl, putAdminProductConfig,
} from '../controllers/productController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const productRoutes = Router();
productRoutes.get('/', listCatalog);
productRoutes.get('/options', getProductOptions);
productRoutes.post('/custom-link', sessionMiddleware, postCrawl);
productRoutes.post('/crawl', sessionMiddleware, postCrawl);
productRoutes.get('/:id', sessionMiddleware, getProduct);
productRoutes.patch('/:id', sessionMiddleware, patchProduct);

export const adminProductRoutes = Router();
adminProductRoutes.get('/products', sessionMiddleware, listAdminCatalog);
adminProductRoutes.post('/products/import', sessionMiddleware, postAdminImport);
adminProductRoutes.get('/product-config', sessionMiddleware, getAdminProductConfig);
adminProductRoutes.put('/product-config', sessionMiddleware, putAdminProductConfig);
