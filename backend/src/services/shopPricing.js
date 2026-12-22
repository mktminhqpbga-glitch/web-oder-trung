import Decimal from 'decimal.js';
import { config } from '../config/env.js';
import { HttpError } from './httpError.js';
import { calculatePricing } from './pricingService.js';

export const defaults = {
  exchange_rate: config.exchangeRate, service_fee_percent: Number(config.serviceFeePercent),
  deposit_percent: 50, minimum_deposit_vnd: 0, china_shipping_vnd: 0, local_shipping_vnd: 0,
};

export function validateRates(input) {
  for (const field of Object.keys(defaults)) {
    const value = input?.[field];
    if (!Number.isFinite(value) || value < 0 ||
        (field.endsWith('_vnd') && (!Number.isSafeInteger(value) || value > 999999999999999)) ||
        (field.endsWith('_percent') && value > 100)) {
      throw new HttpError(400, 'Giá trị không hợp lệ: ' + field);
    }
  }
  try {
    calculatePricing({ ...input, price_cny: 1, quantity: 1 });
  } catch {
    throw new HttpError(400, 'Tỷ giá không hợp lệ.');
  }
  return Object.fromEntries(Object.keys(defaults).map(key => [key, input[key]]));
}

export function quote(totals, items, rates) {
  const china = items.length ? rates.china_shipping_vnd : 0;
  const local = items.length ? rates.local_shipping_vnd : 0;
  const total = totals.total_vnd + china + local;
  if (total > 999999999999999) throw new HttpError(400, 'Tổng tiền gồm phí vận chuyển vượt giới hạn.');
  const minimum = items.some(item => item.source_type === 'customer_link') ? rates.minimum_deposit_vnd : 0;
  const percent = new Decimal(total).times(rates.deposit_percent).div(100).round().toNumber();
  return {
    ...rates, ...totals, subtotal_vnd: totals.total_vnd - totals.service_fee_vnd,
    china_shipping_vnd: china, local_shipping_vnd: local, total_vnd: total,
    deposit_vnd: Math.min(total, Math.max(minimum, percent)),
  };
}
