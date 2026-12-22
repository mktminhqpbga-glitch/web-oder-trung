import { updateRoutes } from './routes/updates.js';
import { sessionMiddleware } from './middleware/session.js';
import { withCommerce } from './services/commerceStore.js';
import { requireAdmin } from './services/paymentConfigService.js';
import { accountRoutes } from './routes/accounts.js';
import { aiRoutes } from './routes/ai.js';
import express from 'express';
import { fileURLToPath } from 'node:url';

import { config } from './config/env.js';
import { pool } from './config/database.js';
import { orderRoutes } from './routes/orders.js';
import { adminProductRoutes, productRoutes } from './routes/products.js';
import { draftRoutes } from './routes/drafts.js';
import { commerceRoutes } from './routes/commerce.js';
import { checkoutPaymentRoutes } from './routes/checkoutPayment.js';
import { adminAfterSalesRoutes } from './routes/afterSales.js';
import { shopRoutes } from './routes/shop.js';
import { supportChatRoutes } from './routes/supportChat.js';
import { startSupportChatCleanup } from './services/supportChatService.js';
import { HttpError } from './services/httpError.js';

const app = express();
app.disable('x-powered-by');
app.use('/api/orders/:id/inspection', express.json({ limit: '4mb' }));
app.use(express.json({ limit: '512kb' }));
for (const file of ['mooz.css', 'mooz.js']) {
  app.get('/' + file, (_req, res) => res.sendFile(fileURLToPath(new URL('../public/' + file, import.meta.url))));
}

app.get('/', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/index.html', import.meta.url)));
});

app.get('/admin',sessionMiddleware,async (req,res) => {
  await withCommerce(db => requireAdmin(db,req.shopSession));
  res.redirect('/#admin');
});

app.get('/health', async (_req, res) => {
  if (!pool) {
    return res.json({ status: 'ok', database: 'memory' });
  }

  try {
    await pool.query('SELECT 1');
    return res.json({ status: 'ok', database: 'connected' });
  } catch {
    return res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.use('/api/account', accountRoutes);
app.use('/api/admin/ai', aiRoutes);
app.use('/api/admin/updates', updateRoutes);
app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/drafts', draftRoutes);
app.use('/api', commerceRoutes);
app.use('/api', checkoutPaymentRoutes);
app.use('/api/admin', adminAfterSalesRoutes);
app.use('/api/admin', adminProductRoutes);
app.use('/api', shopRoutes);
app.use('/api', supportChatRoutes);

app.use((_req, _res, next) => {
  next(new HttpError(404, 'Không tìm thấy endpoint.'));
});

app.use((error, _req, res, _next) => {
  if (error instanceof HttpError) {
    return res.status(error.status).json({ error: error.message });
  }
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'JSON không hợp lệ.' });
  }
  if (error.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Dữ liệu gửi lên quá lớn.' });
  }

  console.error('Lỗi backend.', error.name, error.code);
  return res.status(500).json({ error: 'Không thể xử lý yêu cầu.' });
});

app.listen(config.port, process.env.RENDER === 'true' ? '0.0.0.0' : '127.0.0.1', () => {
  console.log(`Backend đang chạy trên cổng ${config.port} (${pool ? 'PostgreSQL' : 'bộ nhớ tạm'}).`);
});
startSupportChatCleanup();
