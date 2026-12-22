import express from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import { withCommerce } from './commerceStore.js';
import { requireAdmin } from './paymentConfigService.js';
import { HttpError } from './httpError.js';

// The supervisor temporarily owns the normal port while the application is stopped.
// Only an authenticated Admin can read progress; no business writes are served here.
export function createUpdateMaintenanceApp(readStatus) {
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/admin/system-update', sessionMiddleware, async (req, res) => {
    await withCommerce((db) => requireAdmin(db, req.shopSession));
    res.set('Cache-Control', 'no-store').json(await readStatus());
  });
  app.use((_req, res) => {
    res.status(503).set('Retry-After', '5').json({ error: 'MooZ đang bảo trì cập nhật. Đang giữ dữ liệu và kiểm tra phiên bản.' });
  });
  app.use((error, _req, res, _next) => {
    res.status(error instanceof HttpError ? error.status : 503)
      .json({ error: error instanceof HttpError ? error.message : 'Chưa đọc được trạng thái cập nhật. Hãy thử lại.' });
  });
  return app;
}
