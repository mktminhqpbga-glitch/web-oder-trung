import { Router } from 'express';

import { postCrawl } from '../controllers/productController.js';

export const productRoutes = Router();
productRoutes.post('/crawl', postCrawl);
