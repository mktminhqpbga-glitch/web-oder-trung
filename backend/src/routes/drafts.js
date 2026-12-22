import { draftStore } from '../services/localizationDraftStore.js';
import { requireUuid } from '../services/orderService.js';
import { HttpError } from '../services/httpError.js';
import { Router } from 'express';

import { getDrafts, postProcessBatch, postRetryDraft, postScanAndQueue } from '../controllers/localizationDraftController.js';
import { sessionMiddleware } from '../middleware/session.js';
import { withCommerce } from '../services/commerceStore.js';
import { requireAdmin } from '../services/paymentConfigService.js';

export const draftRoutes = Router();
draftRoutes.use(sessionMiddleware, async (req, _res, next) => {
  await withCommerce((db) => requireAdmin(db, req.shopSession));
  next();
});
draftRoutes.post('/scan-and-queue', postScanAndQueue);
draftRoutes.post('/process-batch', postProcessBatch);
draftRoutes.post('/:id/retry', postRetryDraft);
draftRoutes.get('/', getDrafts);

draftRoutes.post('/:id/approve', async (req, res) => {
  const id = requireUuid(req.params.id, 'draft_id');
  const row = await draftStore.finish({ id }, {
    draft_status: 'published', publish_catalog: req.body?.publish_catalog === true,
  });
  if (!row) throw new HttpError(409, 'Chỉ duyệt được bản nháp đã xử lý và đang chờ duyệt.');
  res.json({ id, draft_status: row.draft_status, product_id: row.product_id });
});
