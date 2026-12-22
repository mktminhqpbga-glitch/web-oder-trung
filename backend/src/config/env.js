import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

import { calculatePricing } from '../services/pricingService.js';

try {
  loadEnvFile(fileURLToPath(new URL('../../../.env', import.meta.url)));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}

const port = Number(process.env.BACKEND_PORT ?? 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('BACKEND_PORT phải là số nguyên từ 1 đến 65535.');
}

const crawlerUrl = new URL(process.env.CRAWLER_URL ?? 'http://localhost:8001');
if (!['http:', 'https:'].includes(crawlerUrl.protocol)) {
  throw new Error('CRAWLER_URL phải dùng HTTP hoặc HTTPS.');
}
const crawlerEndpoint = new URL('/parse-url', crawlerUrl);
const shopOrigin = process.env.SHOP_PUBLIC_ORIGIN?.trim();
const shopUrl = shopOrigin ? URL.parse(shopOrigin) : null;
if (shopOrigin && (!shopUrl || !['http:', 'https:'].includes(shopUrl.protocol) ||
    shopUrl.username || shopUrl.password || shopUrl.pathname !== '/' || shopUrl.search || shopUrl.hash)) {
  throw new Error('SHOP_PUBLIC_ORIGIN phải là origin HTTP hoặc HTTPS hợp lệ.');
}

const exchangeRate = process.env.EXCHANGE_RATE_CNY_VND ?? '3500';
const serviceFeePercent = process.env.SERVICE_FEE_PERCENT ?? '5';
const trustProxyHops=Number(process.env.TRUST_PROXY_HOPS??0);
if (!Number.isInteger(trustProxyHops) || trustProxyHops<0 || trustProxyHops>3) throw new Error('TRUST_PROXY_HOPS phải từ 0 đến 3.');
if (process.env.NODE_ENV === 'production' && (!process.env.DATABASE_URL?.trim() ||
    (process.env.SESSION_COOKIE_SECRET?.trim().length ?? 0) < 32 || process.env.SESSION_COOKIE_SECURE !== 'true')) {
  throw new Error('Production cần DATABASE_URL, SESSION_COOKIE_SECRET ít nhất 32 ký tự và SESSION_COOKIE_SECURE=true qua HTTPS.');
}
calculatePricing({
  price_cny: 0,
  quantity: 1,
  exchange_rate: exchangeRate,
  service_fee_percent: serviceFeePercent,
});

export const config = {
  requireProductReview: process.env.NODE_ENV === 'production' || process.env.REQUIRE_PRODUCT_REVIEW === 'true',
  bannerMediaDir: process.env.BANNER_MEDIA_DIR?.trim() || (process.env.MOOZ_UPDATE_STATE_DIR?.trim()
    ? join(process.env.MOOZ_UPDATE_STATE_DIR.trim(),'banner-media') : undefined),
  bannerImageHosts: (process.env.BANNER_IMAGE_ALLOWED_HOSTS || 'alicdn.com').split(',').map(host=>host.trim().toLowerCase()).filter(Boolean),
  imageApiUrl: process.env.AI_IMAGE_API_URL?.trim(),
  imageApiKey: process.env.AI_IMAGE_API_KEY?.trim() || process.env.AI_API_KEY?.trim(),
  imageModel: process.env.AI_IMAGE_MODEL?.trim() || 'gpt-image-1',
  updateEnabled: process.env.MOOZ_UPDATE_ENABLED === 'true',
  trustProxyHops,
  databaseUrl: process.env.DATABASE_URL?.trim() || null,
  port,
  crawlerEndpoint,
  exchangeRate: Number(exchangeRate),
  serviceFeePercent,
  aiApiUrl: process.env.AI_API_URL?.trim(),
  aiApiKey: process.env.AI_API_KEY?.trim(),
  aiModel: process.env.AI_MODEL?.trim(),
  sessionCookieSecret: process.env.SESSION_COOKIE_SECRET?.trim(),
  sessionCookieSecure: process.env.SESSION_COOKIE_SECURE === 'true',
  accountLinkSecret: process.env.ACCOUNT_LINK_SECRET?.trim(),
  paymentConfirmationSecret: process.env.PAYMENT_CONFIRMATION_SECRET?.trim(),
  shopPublicOrigin: shopUrl?.origin,
};
