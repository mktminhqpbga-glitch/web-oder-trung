import { config } from '../config/env.js';
import { HttpError } from './httpError.js';

// Keep credentials in this process only. Never send an existing key to a new URL.
const allowed = new Set([config.aiApiUrl, 'https://api.openai.com/v1/chat/completions',
  ...(process.env.AI_ALLOWED_ENDPOINTS ?? '').split(',').map(value => value.trim())].filter(Boolean));
export const ai = {
  url: config.aiApiUrl || '', model: config.aiModel || '', key: config.aiApiKey || '',
  descriptions: false, images: false,
};

export function aiPreferences({ url, model, descriptions, images }) {
  return { url, model, descriptions, images };
}

export function publicAi(enabled) {
  return { ...aiPreferences(ai), enabled, has_key: !!ai.key, configured: !!(ai.key && ai.url && ai.model) };
}

export function validateAi(input) {
  const next = { ...ai };
  for (const key of ['descriptions', 'images', 'enabled', 'clear_key']) {
    if (input[key] !== undefined && typeof input[key] !== 'boolean') throw new HttpError(400, 'Công tắc không hợp lệ.');
  }
  for (const key of ['url', 'model', 'key']) {
    if (input[key] === undefined) continue;
    if (typeof input[key] !== 'string' || input[key].length > 1024 || /[\r\n]/.test(input[key])) {
      throw new HttpError(400, 'Thông tin AI không hợp lệ.');
    }
    if (key !== 'key' || input.key.trim()) next[key] = input[key].trim();
  }
  if (next.url) {
    const u = URL.parse(next.url);
    if (!allowed.has(next.url) || !u || u.username || u.password || u.search || u.hash ||
        !(u.protocol === 'https:' || (u.protocol === 'http:' && ['127.0.0.1','localhost','[::1]'].includes(u.hostname)))) {
      throw new HttpError(400, 'Địa chỉ chưa được máy chủ cho phép. Kiểm tra AI_ALLOWED_ENDPOINTS.');
    }
  }
  if (input.clear_key || (next.url !== ai.url && !input.key?.trim())) next.key = '';
  next.descriptions = input.descriptions ?? ai.descriptions;
  next.images = input.images ?? ai.images;
  return next;
}

// Only restore non-secret settings, and recheck the server allowlist on every restart.
export function restoreAi(preferences) {
  if (!preferences) return;
  try {
    Object.assign(ai, validateAi(aiPreferences(preferences)));
  } catch {
    ai.key = '';
    console.warn('Cấu hình AI đã lưu không còn hợp lệ. Hãy kiểm tra trong Admin.');
  }
}

// Refuse credential-bearing URLs even when provided via environment variables.
if (ai.url) {
  try {
    validateAi({});
  } catch {
    ai.url = '';
    ai.key = '';
    console.warn('AI_API_URL không hợp lệ. Đã vô hiệu hóa kết nối AI.');
  }
}
