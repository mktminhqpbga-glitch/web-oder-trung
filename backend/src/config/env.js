import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';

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
if (shopOrigin && (!shopUrl || shopUrl.protocol !== 'https:' || !shopUrl.hostname.includes('.') ||
    /(^[0-9.]+$|\.localhost\.?$|\.local\.?$)/.test(shopUrl.hostname) ||
    shopUrl.username || shopUrl.password || shopUrl.pathname !== '/' || shopUrl.search || shopUrl.hash)) {
  throw new Error('SHOP_PUBLIC_ORIGIN phải là tên miền HTTPS công khai, không có đường dẫn.');
}

const exchangeRate = process.env.EXCHANGE_RATE_CNY_VND ?? '3500';
const serviceFeePercent = process.env.SERVICE_FEE_PERCENT ?? '5';
calculatePricing({
  price_cny: 0,
  quantity: 1,
  exchange_rate: exchangeRate,
  service_fee_percent: serviceFeePercent,
});

export const config = {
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
