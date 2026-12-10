import Decimal from 'decimal.js';

import { config } from '../config/env.js';
import { HttpError } from './httpError.js';
import { calculatePricing } from './pricingService.js';
import { store } from './store.js';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizeItems(input) {
  if (!Array.isArray(input) || input.length === 0 || input.length > 100) {
    throw new HttpError(400, 'Một đơn phải có từ 1 đến 100 dòng sản phẩm.');
  }

  return input.map((item) => {
    if (typeof item?.product_id !== 'string' || !uuid.test(item.product_id)) {
      throw new HttpError(400, 'product_id phải là UUID.');
    }
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 2147483647) {
      throw new HttpError(400, 'quantity phải là số nguyên dương trong phạm vi PostgreSQL integer.');
    }
    if (item.sku_name != null && (typeof item.sku_name !== 'string' || item.sku_name.includes('\0'))) {
      throw new HttpError(400, 'sku_name phải là chuỗi văn bản hợp lệ.');
    }
    return {
      product_id: item.product_id.toLowerCase(),
      quantity: item.quantity,
      sku_name: item.sku_name?.trim() || null,
    };
  });
}

export async function createOrder(input) {
  if (typeof input?.user_id !== 'string' || !uuid.test(input.user_id)) {
    throw new HttpError(400, 'user_id phải là UUID.');
  }
  const userId = input.user_id.toLowerCase();
  const items = normalizeItems(input.items);
  const productIds = [...new Set(items.map((item) => item.product_id))];

  return store.createOrder(userId, productIds, (productPrices) => {
    const orderItems = items.map((item) => ({
      ...item,
      unit_price_cny: productPrices.get(item.product_id),
    }));
    const subtotal = orderItems.reduce(
      (sum, item) => sum.plus(new Decimal(item.unit_price_cny).times(item.quantity)),
      new Decimal(0),
    );

    let totals;
    try {
      totals = calculatePricing({
        price_cny: subtotal,
        quantity: 1,
        exchange_rate: config.exchangeRate,
        service_fee_percent: config.serviceFeePercent,
      });
    } catch (error) {
      if (!(error instanceof RangeError)) throw error;
      throw new HttpError(400, 'Tổng tiền vượt phạm vi lưu trữ.');
    }

    return {
      ...totals,
      user_id: userId,
      exchange_rate: config.exchangeRate,
      items: orderItems,
    };
  });
}

export function listOrders() {
  return store.listOrders();
}
