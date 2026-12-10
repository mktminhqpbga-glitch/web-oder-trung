import { config } from '../config/env.js';
import { HttpError } from './httpError.js';
import { calculatePricing } from './pricingService.js';
import { store } from './store.js';

const platforms = new Set(['1688', 'taobao', 'tmall']);

function parseUrl(value) {
  if (typeof value !== 'string' || value.length > 2048 || /\s/.test(value)) {
    throw new HttpError(400, 'Cần cung cấp URL sản phẩm HTTP hoặc HTTPS hợp lệ.');
  }

  let url;
  try {
    url = new URL(value);
  } catch {
    throw new HttpError(400, 'Cần cung cấp URL sản phẩm HTTP hoặc HTTPS hợp lệ.');
  }
  if (!/^https?:\/\//i.test(value) || url.username || url.password || url.href.length > 2048) {
    throw new HttpError(400, 'Cần cung cấp URL sản phẩm HTTP hoặc HTTPS hợp lệ.');
  }

  url.hash = '';
  return url.href;
}

async function requestProduct(url) {
  let response;
  try {
    response = await fetch(config.crawlerEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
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

export async function crawlProduct(value) {
  const url = parseUrl(value);
  const parsed = await requestProduct(url);
  if (parsed?.platform === 'unknown') {
    throw new HttpError(422, 'Chỉ hỗ trợ sản phẩm từ 1688, Taobao và Tmall.');
  }
  if (
    !platforms.has(parsed?.platform) ||
    parsed.source_url !== url ||
    typeof parsed.title_cn !== 'string' ||
    typeof parsed.title_vi !== 'string' ||
    typeof parsed.price_cny !== 'number' ||
    !Array.isArray(parsed.images) ||
    !Array.isArray(parsed.skus)
  ) {
    throw new HttpError(502, 'Dữ liệu sản phẩm từ crawler không đúng định dạng.');
  }

  let price;
  try {
    price = calculatePricing({
      price_cny: parsed.price_cny,
      quantity: 1,
      exchange_rate: config.exchangeRate,
      service_fee_percent: config.serviceFeePercent,
    });
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    throw new HttpError(502, 'Giá sản phẩm từ crawler không hợp lệ.');
  }

  const product = await store.saveProduct({
    source_url: url,
    platform: parsed.platform,
    title_cn: parsed.title_cn,
    title_vi: parsed.title_vi,
    price_cny: price.total_cny,
    images: parsed.images,
    skus: parsed.skus,
  });
  return {
    ...product,
    exchange_rate: config.exchangeRate,
    price_vnd: price.total_vnd - price.service_fee_vnd,
    service_fee_vnd: price.service_fee_vnd,
    total_vnd: price.total_vnd,
  };
}
