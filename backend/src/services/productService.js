import { config } from '../config/env.js';
import { HttpError } from './httpError.js';
import { calculatePricing } from './pricingService.js';
import { withCommerce } from './commerceStore.js';
import { scanImages, scanText } from './localizationAiService.js';
import { optionalText, requireUuid } from './orderService.js';
import { requireAdmin } from './paymentConfigService.js';
import { pagination } from './pagination.js';
import { categories, cdnImages, parseProductUrl, productPlatform, needsProductReview, purchaseBlocked } from './productData.js';

async function requestProduct(url, category) {
  let response;
  try {
    response = await fetch(config.crawlerEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url, category }),
      redirect: 'error',
      signal: AbortSignal.timeout(5000),
    });
  } catch {
    throw new HttpError(502, 'Không kết nối được crawler.');
  }

  if (response.status === 422) {
    throw new HttpError(400, 'Crawler từ chối URL sản phẩm.');
  }
  if (!response.ok) {
    throw new HttpError(502, 'Crawler trả về lỗi.');
  }

  try {
    return await response.json();
  } catch {
    throw new HttpError(502, 'Crawler trả về JSON không hợp lệ.');
  }
}

async function fetchProduct(url, category) {
  const crawlerCategory = categories.has(category) ? category : 'general';
  const platform = productPlatform(url);
  if (!platform) throw new HttpError(422, 'Chỉ hỗ trợ sản phẩm từ 1688, Taobao và Tmall.');
  const parsed = await requestProduct(url, crawlerCategory);
  if (parsed?.platform === 'unknown') {
    throw new HttpError(422, 'Chỉ hỗ trợ sản phẩm từ 1688, Taobao và Tmall.');
  }
  if (
    parsed?.platform !== platform ||
    parsed.source_url !== url ||
    parsed.category !== crawlerCategory ||
    typeof parsed.title_cn !== 'string' ||
    typeof parsed.title_vi !== 'string' ||
    typeof parsed.price_cny !== 'number' ||
    !Array.isArray(parsed.images) ||
    !Array.isArray(parsed.skus) ||
    typeof parsed.fallback_used !== 'boolean' ||
    typeof parsed.blocked_or_unfetchable !== 'boolean' ||
    (parsed.fallback_reason !== null && typeof parsed.fallback_reason !== 'string')
  ) {
    throw new HttpError(502, 'Dữ liệu sản phẩm từ crawler không đúng định dạng.');
  }

  const images = cdnImages(parsed.images);
  const scanned = await scanImages(images.slice(0, 20), {});
  const imageWarnings = [
    ...scanned,
    ...images.slice(20).map((url) => ({ url, status: 'needs_review', reason: 'OCR_PREVIEW_LIMIT' })),
  ];
  const product = {
    source_url: url,
    platform: parsed.platform,
    category,
    title_cn: parsed.title_cn,
    title_vi: parsed.title_vi,
    description_cn: typeof parsed.description_cn === 'string' ? parsed.description_cn : '',
    price_cny: parsed.price_cny,
    images,
    skus: parsed.skus,
    image_cn_warnings_json: imageWarnings,
    crawl_info_json: {
      fallback_used: parsed.fallback_used,
      blocked_or_unfetchable: parsed.blocked_or_unfetchable,
      fallback_reason: parsed.fallback_reason,
    },
  };
  productPricing(product.price_cny, 502);
  return product;
}

function productPricing(cny, errorStatus = 409) {
  let price;
  try {
    price = calculatePricing({
      price_cny: cny, quantity: 1, exchange_rate: config.exchangeRate, service_fee_percent: config.serviceFeePercent,
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new HttpError(errorStatus, 'Giá sản phẩm không hợp lệ hoặc vượt phạm vi quy đổi.');
  }
  return {
    price_cny: price.total_cny,
    exchange_rate: config.exchangeRate,
    price_vnd: price.total_vnd - price.service_fee_vnd,
    service_fee_vnd: price.service_fee_vnd,
    total_vnd: price.total_vnd,
  };
}

function productResponse(product) {
  const { crawl_info_json: crawl, ...row } = product;
  return {
    ...row,
    purchase_blocked: purchaseBlocked(product),
    reviewed_at: crawl?.reviewed_at ?? null,
    fallback_used: crawl?.fallback_used ?? false,
    blocked_or_unfetchable: crawl?.blocked_or_unfetchable ?? false,
    fallback_reason: crawl?.fallback_reason ?? null,
    ...productPricing(product.price_cny),
    source_chinese_fields: scanText({ title: product.title_cn, description: product.description_cn, skus: product.skus }),
    visible_chinese_fields: scanText({
      title: product.title_vi || product.title_cn,
      description: product.description_vi || product.description_cn,
      skus: product.localized_at ? product.skus_vi_json : product.skus,
    }),
  };
}

function featureRequired(settings) {
  if (!settings.customer_custom_link_enabled) {
    throw new HttpError(409, 'Tính năng xem và đặt sản phẩm theo link khách hàng đang tắt.');
  }
}

const unavailable = () => new HttpError(404, 'Không tìm thấy sản phẩm khả dụng.');

export async function requireCategory(db, slug, activeOnly = false) {
  const category = typeof slug === 'string' && await db.getCategory(slug);
  if (!category || (activeOnly && !category.is_active)) throw new HttpError(400, 'Ngành hàng không hợp lệ hoặc đã ẩn.');
}

async function previewFor(db, session, row) {
  if (!row.is_active) throw unavailable();
  const result = productResponse(row);
  if (row.source_type === 'customer_link') {
    if (session.userId && !await db.getUser(session.userId)) throw new HttpError(404, 'Không tìm thấy người dùng.');
    await db.grantProduct(session, row.id);
  }
  return result;
}

export async function customerPreview(session, input) {
  const url = parseProductUrl(input?.url);
  const category = input.category ?? 'general';
  const cached = await withCommerce(async (db) => {
    await db.lockCarts([session]);
    featureRequired(await db.getPaymentConfig('read'));
    await requireCategory(db, category, true);
    const existing = await db.findCatalogProduct({ sourceUrl: url }, true);
    return existing ? previewFor(db, session, existing) : null;
  });
  if (cached) return cached;

  const data = await fetchProduct(url, category);
  return withCommerce(async (db) => {
    await db.lockCarts([session]);
    featureRequired(await db.getPaymentConfig('read'));
    await requireCategory(db, category, true);
    if (session.userId && !await db.getUser(session.userId)) throw new HttpError(404, 'Không tìm thấy người dùng.');
    const inserted = await db.saveCatalogProduct({ ...data, source_type: 'customer_link', is_active: true }, true);
    const row = inserted ?? await db.findCatalogProduct({ sourceUrl: url }, true);
    return previewFor(db, session, row);
  });
}

export async function adminImportProduct(session, input) {
  const category = input?.category ?? 'general';
  await withCommerce(async (db) => {
    await requireAdmin(db, session);
    await requireCategory(db, category);
  });
  const url = parseProductUrl(input?.url);
  if (input?.publish !== undefined && typeof input.publish !== 'boolean') {
    throw new HttpError(400, 'publish phải là boolean.');
  }
  const data = await fetchProduct(url, category);
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const existing = await db.findCatalogProduct({ sourceUrl: url }, true);
    if (existing && needsProductReview(data) && (!needsProductReview(existing) ||
        (config.requireProductReview && existing.source_type === 'customer_link'))) {
      throw new HttpError(409, 'Crawler chỉ trả dữ liệu mẫu. Đã giữ nguyên sản phẩm hiện có.');
    }
    const previousWarnings = new Map((existing?.image_cn_warnings_json ?? [])
      .filter((warning) => warning.status === 'contains_chinese').map((warning) => [warning.url, warning]));
    const warnings = data.image_cn_warnings_json.map((warning) => warning.status === 'needs_review'
      ? previousWarnings.get(warning.url) ?? warning : warning);
    const isActive = !purchaseBlocked(data) && (input.publish ?? (existing?.source_type === 'admin_catalog' && existing.is_active));
    return productResponse(await db.saveCatalogProduct({
      ...data, source_type: 'admin_catalog', is_active: isActive, image_cn_warnings_json: warnings,
    }));
  });
}

export function catalogProducts(query, adminSession) {
  const { category, q, sort = 'newest' } = query;
  if (!['newest','price_asc','price_desc'].includes(sort)) throw new HttpError(400, 'Cách sắp xếp không hợp lệ.');
  const term = optionalText(q, 'q', 120) ?? '';
  const limit = pagination(query.limit, 'limit', 20, 1, 100);
  const offset = pagination(query.offset, 'offset', 0, 0, 2147483647);
  return withCommerce(async (db) => {
    if (adminSession) await requireAdmin(db, adminSession);
    if (category !== undefined) await requireCategory(db, category);
    const products = await db.listCatalog({
      category: category ?? null, term, sort, limit: limit + 1, offset, includeInactive: Boolean(adminSession),
    });
    return { products: products.slice(0, limit).map(productResponse), has_more: products.length > limit, limit, offset };
  });
}

export function readProduct(session, productId) {
  const id = requireUuid(productId, 'product_id');
  return withCommerce(async (db) => {
    const settings = await db.getPaymentConfig('read');
    const row = await db.findCatalogProduct({ id });
    if (!row?.is_active) throw unavailable();
    if (row.source_type === 'customer_link') {
      if (!(await db.grantedProducts(session, [id])).has(id)) throw unavailable();
      featureRequired(settings);
    }
    return productResponse(row);
  });
}

export function patchCatalogProduct(session, productId, input) {
  const id = requireUuid(productId, 'product_id');
  if (!input || typeof input !== 'object' || Array.isArray(input) || !Object.keys(input).length) {
    throw new HttpError(400, 'Cần trường cập nhật sản phẩm.');
  }
  const patch = {};
  for (const [key, value] of Object.entries(input)) {
    switch (key) {
      case 'title_vi':
        patch.title_vi = optionalText(value, key, 500);
        if (!patch.title_vi) throw new HttpError(400, 'title_vi không được để trống.');
        break;
      case 'description_vi':
        patch.description_vi = optionalText(value, key, 12000) ?? '';
        break;
      case 'category':
        patch.category = value;
        break;
      case 'is_active':
        if (typeof value !== 'boolean') throw new HttpError(400, 'is_active phải là boolean.');
        patch.is_active = value;
        break;
      case 'price_cny':
        if (typeof value !== 'number') throw new HttpError(400, 'price_cny phải là số.');
        patch.price_cny = productPricing(value, 400).price_cny;
        break;
      default:
        throw new HttpError(400, `Không hỗ trợ cập nhật trường ${key}.`);
    }
  }
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    if (Object.hasOwn(patch, 'category')) await requireCategory(db, patch.category);
    const product = await db.findCatalogProduct({ id }, true);
    if (product?.source_type !== 'admin_catalog') throw unavailable();
    const proposed = { ...product, ...patch };
    if (patch.is_active && purchaseBlocked(product)) throw new HttpError(409, 'Cần xác minh sản phẩm trước khi hiển thị.');
    productPricing(proposed.price_cny);
    return productResponse(await db.updateCatalog(proposed));
  });
}

export function listProductReviews(session, query) {
  return withCommerce(async db => {
    await requireAdmin(db, session);
    const offset = pagination(query.offset, 'offset', 0);
    const rows = await db.listProductReviews(offset);
    return { products: rows.slice(0, 20).map(productResponse), has_more: rows.length > 20, offset };
  });
}

export function customerLinks(session, query) {
  const offset = pagination(query.offset, 'offset', 0);
  return withCommerce(async db => {
    await db.lockCarts([session]);
    featureRequired(await db.getPaymentConfig('read'));
    const rows = await db.customerLinks(session, offset);
    const products = rows.slice(0,10).map(product => ({
      id: product.id, platform: product.platform, source_url: product.source_url,
      purchase_blocked: purchaseBlocked(product), reviewed_at: product.crawl_info_json?.reviewed_at ?? null,
      ...(!purchaseBlocked(product) && {title_vi: product.title_vi, ...productPricing(product.price_cny)}),
    }));
    return { products, has_more: rows.length > 10, offset };
  });
}

// Confirm the actual listing without granting public access to a customer's link.
export async function reviewProduct(session, productId, input) {
  const id = requireUuid(productId, 'product_id');
  await withCommerce(db => requireAdmin(db, session));
  const title = optionalText(input?.title_vi, 'Tên sản phẩm', 500);
  if (!title || input.confirmed !== true || typeof input.price_cny !== 'number' || input.price_cny <= 0 ||
      Object.keys(input).some(key => !['confirmed','title_vi','price_cny','images','skus'].includes(key))) {
    throw new HttpError(400, 'Cần xác nhận đã kiểm tra link, tên sản phẩm và giá CNY lớn hơn 0.');
  }
  const price = productPricing(input.price_cny, 400).price_cny;
  const images = input.images ?? [];
  const skus = input.skus ?? [];
  if (!Array.isArray(images) || images.length > 10 || images.some(url => typeof url !== 'string' || url.length > 2048)
      || cdnImages(images).length !== images.length) {
    throw new HttpError(400, 'Chỉ nhận tối đa 10 URL ảnh HTTPS alicdn.com khác nhau.');
  }
  if (!Array.isArray(skus) || skus.length > 100 || skus.some(name => !optionalText(name, 'Mẫu mã', 250))
      || new Set(skus.map(name => name.trim())).size !== skus.length) {
    throw new HttpError(400, 'Cần danh sách tối đa 100 mẫu mã khác nhau.');
  }
  const urls = cdnImages(images);
  const warnings = await scanImages(urls, {});
  return withCommerce(async db => {
    await requireAdmin(db, session);
    const product = await db.findCatalogProduct({ id }, true);
    if (!product) throw unavailable();
    if (!needsProductReview(product)) throw new HttpError(409, 'Sản phẩm đã được xử lý. Hãy tải lại danh sách.');
    const names = skus.map(name => name.trim());
    const row = await db.reviewProduct({
      ...product, title_vi: title, price_cny: price, images: urls, skus: names, skus_vi_json: names,
      image_cn_warnings_json: warnings,
      crawl_info_json: { ...product.crawl_info_json, reviewed_at: (await db.now()).toISOString(), reviewed_by: session.userId },
    });
    return productResponse(row);
  });
}

export function productLinkOptions(adminSession, input) {
  return withCommerce(async (db) => {
    if (adminSession) await requireAdmin(db, adminSession);
    const settings = await db.getPaymentConfig(input === undefined ? undefined : 'write');
    if (input !== undefined) {
      if (!input || Object.keys(input).length !== 1 || typeof input.customer_custom_link_enabled !== 'boolean') {
        throw new HttpError(400, 'customer_custom_link_enabled phải là boolean.');
      }
      await db.savePaymentConfig({ ...settings, customer_custom_link_enabled: input.customer_custom_link_enabled });
      return { customer_custom_link_enabled: input.customer_custom_link_enabled };
    }
    return { customer_custom_link_enabled: settings.customer_custom_link_enabled };
  });
}
