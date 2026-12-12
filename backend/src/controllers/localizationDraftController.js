import { listDrafts, processDraftBatch, scanAndQueue } from '../services/localizationDraftService.js';
import { draftStore } from '../services/localizationDraftStore.js';
import { requireUuid } from '../services/orderService.js';
import { HttpError } from '../services/httpError.js';

export async function postScanAndQueue(req, res) {
  const result = await scanAndQueue(req.body);
  res.status(result.drafts.length ? 201 : 200).json(result);
}

export async function postProcessBatch(req, res) {
  res.json(await processDraftBatch(req.body));
}

export async function getDrafts(req, res) {
  res.json(await listDrafts(req.query));
}

export async function postRetryDraft(req, res) {
  const id = requireUuid(req.params.id, 'draft_id');
  const draft = await draftStore.resetFailed(id);
  if (!draft) throw new HttpError(409, 'Chỉ đặt lại được bản nháp ở trạng thái failed.');
  res.json({ id: draft.id, draft_status: draft.draft_status, attempt_count: draft.attempt_count });
}
