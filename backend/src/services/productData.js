import { HttpError } from './httpError.js';
import { config } from '../config/env.js';

export function needsProductReview(product) {
  const crawl = product.crawl_info_json;
  return Boolean((crawl?.fallback_used || crawl?.blocked_or_unfetchable) && !crawl.reviewed_at);
}

export function purchaseBlocked(product) {
  return config.requireProductReview && needsProductReview(product);
}

export const categories = new Set(['fashion', 'home_living', 'accessories', 'electronics', 'mother_baby', 'general']);

export function parseProductUrl(value) {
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

export function cdnImages(images) {
  const urls = new Set();
  for (const image of images) {
    const url = typeof image === 'string' ? URL.parse(image) : null;
    if (
      url?.protocol === 'https:' &&
      !url.username && !url.password && !url.port && url.pathname !== '/' &&
      /^(?:[a-z0-9-]+\.)*alicdn\.com$/.test(url.hostname)
    ) {
      url.hash = '';
      urls.add(url.href);
    }
  }
  return [...urls];
}

export function productPlatform(sourceUrl) {
  const hostname = new URL(sourceUrl).hostname.replace(/\.$/, '');
  for (const platform of ['1688', 'taobao', 'tmall']) {
    const domain = `${platform}.com`;
    if (hostname === domain || hostname.endsWith(`.${domain}`)) return platform;
  }
  return null;
}
