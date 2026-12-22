import { Router } from 'express';
import { config } from '../config/env.js';
import { sessionMiddleware } from '../middleware/session.js';
import { requireAdmin } from '../services/paymentConfigService.js';
import { withCommerce } from '../services/commerceStore.js';
import { aiTasks, chatJson } from '../services/localizationAiService.js';
import { HttpError } from '../services/httpError.js';

export const aiRoutes = Router();
aiRoutes.use(sessionMiddleware, async (req, _res, next) => {
  await withCommerce(db => requireAdmin(db, req.shopSession));
  next();
});

// Runtime overrides last for this process only. Never return or persist the credential.
const settings = () => ({
  url: config.aiApiUrl ?? '', model: config.aiModel ?? '', tasks: aiTasks,
  configured: Boolean(config.aiApiUrl && config.aiModel && config.aiApiKey),
});
aiRoutes.get('/', (_req, res) => res.json(settings()));
aiRoutes.put('/', (req, res) => {
  const { url, model, key, tasks } = req.body ?? {};
  const endpoint = typeof url === 'string' && URL.parse(url);
  if (url !== '' && (endpoint?.protocol !== 'https:' || endpoint.username || endpoint.password ||
      endpoint.search || endpoint.hash || !process.env.AI_ALLOWED_ORIGINS?.split(',').includes(endpoint.origin))) {
    throw new HttpError(400, 'Địa chỉ HTTPS phải thuộc AI_ALLOWED_ORIGINS và không chứa khóa.');
  }
  if (typeof model !== 'string' || model.length > 150 || typeof key !== 'string' || key.length > 4096 ||
      Object.keys(aiTasks).some(k => typeof tasks?.[k] !== 'boolean')) {
    throw new HttpError(400, 'Cấu hình AI không hợp lệ.');
  }
  config.aiApiKey = key.trim() || (url === config.aiApiUrl ? config.aiApiKey : '');
  config.aiApiUrl = url;
  config.aiModel = model.trim();
  for (const k of Object.keys(aiTasks)) aiTasks[k] = tasks[k];
  res.json(settings());
});
aiRoutes.post('/test', async (_req, res) => {
  if (!settings().configured) throw new HttpError(409, 'AI chưa cấu hình.');
  try {
    const result = await chatJson('Trả JSON {"ok":true}', 'Kiểm tra kết nối');
    if (result.ok !== true) throw new Error();
    res.json({ ok: true });
  } catch {
    throw new HttpError(502, 'Không nhận được phản hồi hợp lệ từ AI.');
  }
});
