import express from 'express';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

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
import { accountRoutes } from './routes/accounts.js';
import { operationsRoutes } from './routes/operations.js';
import { systemUpdateRoutes } from './routes/systemUpdate.js';
import { bannerRoutes } from './routes/banners.js';
import { startBannerWorker } from './services/bannerWorker.js';
import { bannerMediaDir, bannerImageFilename } from './services/bannerMedia.js';
import { startSupportChatCleanup } from './services/supportChatService.js';
import { HttpError } from './services/httpError.js';

export const app = express();
let maintenance = process.env.MOOZ_MANAGED === '1' && process.env.MOOZ_MAINTENANCE === '1';
const releaseInfo = () => ({ release_commit: process.env.MOOZ_RUNNING_COMMIT ?? null, maintenance });
app.disable('x-powered-by');
app.set('trust proxy',config.trustProxyHops);
app.use((req, res, next) => {
  if (maintenance && req.path !== '/health' && req.path !== '/' &&
      !(req.method === 'GET' && req.path === '/api/admin/system-update')) {
    return res.status(503).set('Retry-After', '5').json({ error: 'MooZ đang cập nhật. Vui lòng thử lại sau ít giây.' });
  }
  next();
});
app.use(express.json());
app.use('/api', (req, _res, next) => {
  const origin=req.get('Origin');
  if (origin && ['POST','PUT','PATCH','DELETE'].includes(req.method) && URL.parse(origin)?.host !== req.get('Host')) {
    throw new HttpError(403,'Không chấp nhận thao tác từ website khác.');
  }
  next();
});

app.get('/', (_req, res) => {
  res.sendFile(fileURLToPath(new URL('../public/index.html', import.meta.url)));
});
app.get('/media/banners/:filename', (req,res) => {
  const filename=bannerImageFilename(req.params.filename);
  if (!filename) return res.status(404).end();
  res.set('X-Content-Type-Options','nosniff');
  res.sendFile(filename,{root:bannerMediaDir,immutable:true,maxAge:'1y'},error=>{
    if (error&&!res.headersSent) res.status(error.statusCode===404?404:500).end();
  });
});

app.get('/health', async (_req, res) => {
  if (!pool) {
    return res.json({ status: 'ok', database: 'memory', schema_version:20261215, ...releaseInfo() });
  }

  try {
    await pool.query('SELECT 1');
    const {rows:[schema]}=await pool.query("SELECT to_regclass('app_schema_versions') AS name");
    const ready=schema.name && (await pool.query(`SELECT 1 FROM app_schema_versions WHERE version=$1
      AND (SELECT count(*) FROM information_schema.columns WHERE table_schema=current_schema()
        AND table_name='order_items' AND column_name IN ('product_title','source_url'))=2`,[20261215])).rowCount>0;
    if (!ready) return res.status(503).json({status:'degraded',database:'connected',schema:'outdated',required_schema_version:20261215});
    return res.json({ status: 'ok', database: 'connected',schema_version:20261215, ...releaseInfo() });
  } catch {
    return res.status(503).json({ status: 'degraded', database: 'unavailable' });
  }
});

app.use('/api/products', productRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/drafts', draftRoutes);
app.use('/api', commerceRoutes);
app.use('/api', checkoutPaymentRoutes);
app.use('/api/admin', adminAfterSalesRoutes);
app.use('/api/admin', adminProductRoutes);
app.use('/api', shopRoutes);
app.use('/api', supportChatRoutes);
app.use('/api/auth', accountRoutes);
app.use('/api', operationsRoutes);
app.use('/api', systemUpdateRoutes);
app.use('/api', bannerRoutes);

app.use((_req, _res, next) => {
  next(new HttpError(404, 'Không tìm thấy endpoint.'));
});

app.use((error, _req, res, _next) => {
  if (error instanceof HttpError) {
    if (error.status===429) res.set('Retry-After','900');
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

// Importing the route tree must not bind a port or start background jobs.
export function startServer() {
  const server = app.listen(config.port, '127.0.0.1', () => {
    console.log(`Backend đang chạy trên cổng ${config.port} (${pool ? 'PostgreSQL' : 'bộ nhớ tạm'}).`);
  });
  let cleanupStarted = false;
  let stopBanners;
  const startJobs = () => {
    if (!cleanupStarted) { startSupportChatCleanup(); stopBanners=startBannerWorker(); cleanupStarted = true; }
  };
  if (!maintenance) startJobs();
  if (process.env.MOOZ_MANAGED === '1' && process.send) process.on('message', (message) => {
    if (message?.type !== 'mooz:ready') return;
    maintenance = false;
    startJobs();
    process.send({ type: 'mooz:ready:ack', id: message.id });
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => {
    server.close(async () => { await stopBanners?.(); await pool?.end(); process.exit(0); });
    server.closeIdleConnections();
    setTimeout(() => process.exit(1), 10000).unref();
  });
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
