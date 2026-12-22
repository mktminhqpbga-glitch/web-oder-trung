import { config } from '../config/env.js';
import { calculatePricing } from '../services/pricingService.js';
import { productLinkOptions } from '../services/productService.js';
import { HttpError } from '../services/httpError.js';
import { parseProductUrl, productPlatform } from '../services/productData.js';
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

// Quotes are unverified. Never persist client-supplied prices in the catalog or cart.
productRoutes.post('/estimate', sessionMiddleware, async (req, res) => {
  const { url, title, price_cny, quantity = 1 } = req.body ?? {};
  const source = parseProductUrl(url);
  if (source.length > 1500 || productPlatform(source) !== '1688' || typeof title !== 'string' || !title.trim() || title.length > 200 ||
      typeof price_cny !== 'number' || !(price_cny > 0)) throw new HttpError(400, 'Cần link 1688, tên và giá CNY hợp lệ.');
  if (!(await productLinkOptions()).customer_custom_link_enabled) throw new HttpError(409, 'Đặt hộ đang tắt.');
  try {
    const price = calculatePricing({ price_cny, quantity, exchange_rate: config.exchangeRate, service_fee_percent: config.serviceFeePercent });
    res.json({ ...price, url: source, title: title.trim(), quantity, price_cny, verified: false });
  } catch (error) {
    if (error instanceof RangeError) throw new HttpError(400, 'Kiểm tra số lượng và giá CNY (tối đa hai số lẻ).');
    throw error;
  }
});
