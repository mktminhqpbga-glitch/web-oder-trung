import express from 'express';

import { config } from './config/env.js';
import { pool } from './config/database.js';
import { orderRoutes } from './routes/orders.js';
import { productRoutes } from './routes/products.js';
import { HttpError } from './services/httpError.js';

const app = express();
app.disable('x-powered-by');
app.use(express.json());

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

app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);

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

app.listen(config.port, '127.0.0.1', () => {
  console.log(`Backend đang chạy trên cổng ${config.port} (${pool ? 'PostgreSQL' : 'bộ nhớ tạm'}).`);
});
