import { HttpError } from './httpError.js';
import { normalizeVietnamese, scanImages, scanText, isRecord } from './localizationAiService.js';
import { draftStatuses, draftStore } from './localizationDraftStore.js';
import { calculatePricing } from './pricingService.js';
import { cdnImages, parseProductUrl, productPlatform } from './productData.js';
import { withCommerce } from './commerceStore.js';
import { requireCategory } from './productService.js';
import { store } from './store.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const maxBatch = 20;
const maxImages = 20;

function text(value, field, max, required = false) {
  if (typeof value !== 'string' || value.length > max || value.includes('\0') ||
      (required && !value.trim())) {
    throw new HttpError(400, `${field} phải là chuỗi hợp lệ, tối đa ${max} ký tự.`);
  }
  return value.trim();
}

function validSku(value, depth = 0) {
  if (value === null || typeof value === 'boolean' || Number.isFinite(value)) return true;
  if (typeof value === 'string') return value.length <= 2000 && !value.includes('\0');
  if (depth >= 8) return false;
  if (Array.isArray(value)) return value.length <= 100 && value.every((item) => validSku(item, depth + 1));
  return isRecord(value) && Object.keys(value).length <= 30 &&
    Object.entries(value).every(([key, item]) => key.length <= 200 && !key.includes('\0') && validSku(item, depth + 1));
}

function sourceText(draft) {
  return { title: draft.title_cn, description: draft.description_cn, skus: draft.skus_json };
}

function scanResult(fields, warnings) {
  return {
    remaining_fields_json: fields,
    image_cn_warnings_json: warnings,
    has_remaining_chinese: fields.length > 0 || warnings.some(({ status }) => status === 'contains_chinese'),
  };
}

function draftResponse(draft) {
  const { image_ocr_json: _mockOcr, retry_generation: _generation, ...result } = draft;
  return {
    ...result,
    price_cny: Number(result.price_cny),
    error_code: result.draft_status === 'failed' && result.attempt_count > result.max_attempts
      ? 'MAX_RETRIES_EXCEEDED'
      : null,
  };
}

function normalizeImages(rawImages, rawOcr) {
  if (!Array.isArray(rawImages) || rawImages.length > maxImages) {
    throw new HttpError(400, `images phải là mảng có tối đa ${maxImages} URL ảnh.`);
  }
  if (rawImages.some((url) => typeof url !== 'string' || url.length > 2048 || cdnImages([url]).length !== 1)) {
    throw new HttpError(400, 'Ảnh bản nháp phải dùng URL HTTPS thuộc alicdn.com.');
  }
  const images = cdnImages(rawImages);

  if (!isRecord(rawOcr) || Object.keys(rawOcr).length > maxImages) {
    throw new HttpError(400, 'image_ocr phải là đối tượng URL ảnh → văn bản OCR mẫu.');
  }
  const ocr = Object.fromEntries(Object.entries(rawOcr).map(([url, value]) => {
    const [normalized] = cdnImages([url]);
    if (!images.includes(normalized)) throw new HttpError(400, 'URL trong image_ocr phải có trong danh sách ảnh.');
    return [normalized, text(value, 'image_ocr', 8000)];
  }));
  return { images, ocr };
}

async function normalizeInput(item) {
  if (!isRecord(item)) throw new HttpError(400, 'Mỗi mục bản nháp phải là một đối tượng.');
  const id = item.product_id ?? item.id;
  if (id != null && (typeof id !== 'string' || !uuid.test(id))) {
    throw new HttpError(400, 'product_id phải là UUID.');
  }

  let sourceUrl = item.source_url ?? item.url;
  if (sourceUrl != null) sourceUrl = parseProductUrl(sourceUrl);
  if (id == null && !sourceUrl) throw new HttpError(400, 'Cần có product_id hoặc source_url.');
  const product = await store.findProduct({ id: id?.toLowerCase(), sourceUrl });
  if (id != null && !product) throw new HttpError(404, 'Không tìm thấy sản phẩm liên kết.');
  if (product && sourceUrl && sourceUrl !== product.source_url) {
    throw new HttpError(400, 'source_url khác URL của sản phẩm liên kết.');
  }
  sourceUrl ??= product.source_url;
  const platform = productPlatform(sourceUrl);
  if (!platform) throw new HttpError(400, 'Nguồn sản phẩm phải là 1688, Taobao hoặc Tmall.');

  const category = item.category ?? product?.category ?? 'general';
  await withCommerce((db) => requireCategory(db, category));
  const skus = item.skus_json ?? item.skus ?? product?.skus ?? [];
  if (!Array.isArray(skus) || !validSku(skus)) {
    throw new HttpError(400, 'skus phải là mảng JSON hợp lệ với tối đa 100 mục.');
  }
  const { images, ocr } = normalizeImages(
    item.images_json ?? item.images ?? product?.images ?? [],
    item.image_ocr ?? {},
  );

  let price;
  try {
    price = calculatePricing({
      price_cny: product?.price_cny ?? item.price_cny, quantity: 1, exchange_rate: 1, service_fee_percent: 0,
    }).total_cny;
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new HttpError(400, 'Cần price_cny hợp lệ cho sản phẩm chưa có trong danh mục.');
  }

  return {
    product_id: product?.id ?? null,
    source_url: sourceUrl,
    platform,
    category,
    price_cny: price,
    title_cn: text(item.title_cn ?? item.title ?? product?.title_cn, 'title_cn', 500, true),
    description_cn: text(item.description_cn ?? item.description ?? product?.description_cn ?? '', 'description_cn', 12000),
    skus_json: skus,
    images_json: images,
    image_ocr_json: ocr,
  };
}

export async function scanAndQueue(body) {
  const items = Array.isArray(body) ? body : body?.items;
  if (!Array.isArray(items) || !items.length || items.length > maxBatch) {
    throw new HttpError(400, `items phải có từ 1 đến ${maxBatch} mục.`);
  }
  const input = await Promise.all(items.map(normalizeInput));
  const rows = [];
  const skipped = [];
  const seen = new Set();

  for (const draft of input) {
    if (seen.has(draft.source_url)) {
      skipped.push({ source_url: draft.source_url, reason: 'DUPLICATE_IN_BATCH' });
      continue;
    }
    seen.add(draft.source_url);
    const fields = scanText(sourceText(draft));
    const warnings = await scanImages(draft.images_json, draft.image_ocr_json);
    if (!fields.length && !warnings.length) {
      skipped.push({ source_url: draft.source_url, reason: 'NO_LOCALIZATION_NEEDED' });
      continue;
    }
    rows.push({ ...draft, ...scanResult(fields, warnings) });
  }

  const drafts = rows.length ? await draftStore.enqueue(rows) : [];
  const queuedUrls = new Set(drafts.map(({ source_url }) => source_url));
  for (const { source_url } of rows) {
    if (!queuedUrls.has(source_url)) skipped.push({ source_url, reason: 'DRAFT_ALREADY_ACTIVE' });
  }

  return { drafts: drafts.map(draftResponse), skipped };
}

async function processDraft(draft) {
  if (draft.attempt_count > draft.max_attempts) {
    const reason = draft.last_error ?? 'Lượt xử lý trước bị gián đoạn.';
    return draftStore.finish(draft, {
      draft_status: 'failed',
      last_error: `Đã vượt giới hạn ${draft.max_attempts} lần xử lý. ${reason}`,
    });
  }

  const source = sourceText(draft);
  let translated;
  let error;
  try {
    const settings = await withCommerce((db) => db.getPaymentConfig());
    translated = await normalizeVietnamese(source, draft.last_error, settings.ai_translation !== false);
  } catch (failure) {
    error = failure.message;
  }

  if (!await draftStore.rescan(draft)) return undefined;
  const fields = scanText(translated ?? source);
  const previousFindings = new Map(draft.image_cn_warnings_json
    .filter(({ status }) => status === 'contains_chinese').map((warning) => [warning.url, warning]));
  const warnings = (await scanImages(draft.images_json, draft.image_ocr_json)).map((warning) => {
    const previous = previousFindings.get(warning.url);
    return previous && warning.status === 'needs_review'
      ? { ...previous, rescan_reason: warning.reason }
      : warning;
  });
  const scan = scanResult(fields, warnings);

  const problems = [];
  if (error) problems.push(error);
  if (fields.length) problems.push(`Còn chữ Hán trong các trường ${fields.join(', ')}.`);
  const markedImages = warnings.filter(({ status }) => status === 'contains_chinese').length;
  if (markedImages) problems.push(`Phát hiện chữ Hán trong ${markedImages} ảnh. Cần xử lý ảnh trước khi xuất bản.`);

  const result = {
    ...scan,
    title_vi: translated?.title ?? null,
    description_vi: translated?.description ?? null,
    skus_vi_json: translated?.skus ?? null,
    draft_status: problems.length ? 'retry_queued' : 'published',
    last_error: problems.length ? problems.join(' ') : null,
  };

  try {
    return await draftStore.finish(draft, result);
  } catch (error) {
    if (result.draft_status !== 'published') throw error;
    return draftStore.finish(draft, {
      ...result,
      draft_status: 'retry_queued',
      last_error: 'Không thể ghi dữ liệu Việt hóa vào sản phẩm chính thức.',
    });
  }
}

function integer(value, name, min, max) {
  const number = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  if (!Number.isSafeInteger(number) || number < min || number > max) {
    throw new HttpError(400, `${name} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return number;
}

export async function processDraftBatch(body) {
  const limit = integer(body?.limit ?? 5, 'limit', 1, maxBatch);
  const candidates = await draftStore.candidates(limit);
  const results = [];
  for (const candidate of candidates) {
    const draft = await draftStore.claim(candidate);
    if (!draft) continue;
    const result = await processDraft(draft);
    if (result) results.push(draftResponse(result));
  }
  return { results };
}

export async function listDrafts(query) {
  const status = query.status ?? null;
  if (status !== null && !draftStatuses.has(status)) throw new HttpError(400, 'Trạng thái bản nháp không hợp lệ.');
  const limit = integer(query.limit ?? 50, 'limit', 1, 100);
  const offset = integer(query.offset ?? 0, 'offset', 0, 2147483647);
  const drafts = await draftStore.list(status, limit, offset);
  return { drafts: drafts.map(draftResponse), limit, offset };
}
