import { HttpError } from './httpError.js';
import { calculatePricing } from './pricingService.js';

function validPrice(value) {
  try {
    if (typeof value === 'number' && value > 0) {
      return calculatePricing({price_cny:value,quantity:1,exchange_rate:1,service_fee_percent:0}).total_cny;
    }
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
  }
  throw new HttpError(400,'Giá phân loại phải dương, tối đa hai chữ số thập phân.');
}

function validMinimum(value) {
  if (!Number.isInteger(value) || value < 1 || value > 2147483647) {
    throw new HttpError(400,'Số lượng tối thiểu phải là số nguyên dương.');
  }
  return value;
}

export function variants(product) {
  return product.skus_vi_json?.length ? product.skus_vi_json : product.skus ?? [];
}

export function variantName(value) {
  return typeof value === 'string' ? value : value?.name ?? value?.sku_name ?? value?.title;
}

export function validateVariants(list) {
  if (!Array.isArray(list) || list.length > 100) throw new HttpError(400,'Tối đa 100 phân loại.');
  const seen = new Set();
  for (const sku of list) {
    const name = variantName(sku);
    if (typeof name !== 'string' || !name.trim() || name.trim() !== name || name.length > 250 || seen.has(name)) {
      throw new HttpError(400,'Mỗi mẫu cần có một tên riêng, không để trống hay trùng nhau.');
    }
    seen.add(name);
    let lower = validMinimum(sku.min_quantity ?? 1);
    if (sku.price_cny != null) validPrice(sku.price_cny);
    const tiers = sku.tiers ?? [];
    if (!Array.isArray(tiers) || tiers.length > 20) throw new HttpError(400,'Tối đa 20 bậc giá mỗi mẫu.');
    for (const tier of tiers) {
      if (validMinimum(tier?.min_quantity) <= lower) throw new HttpError(400,'Mốc số lượng phải tăng dần.');
      validPrice(tier.price_cny);
      lower = tier.min_quantity;
    }
  }
}

export function hasVariantPricing(list) {
  return list.some(s => s?.price_cny != null || s?.min_quantity != null || s?.tiers?.length);
}

export function unitPrice(product, item) {
  const list = variants(product);
  if (!hasVariantPricing(list)) return Number(product.price_cny);
  const selected = list.find(s => variantName(s) === item.sku_name);
  if (!selected) throw new HttpError(409,'Mẫu không khả dụng. Vui lòng chọn lại phân loại.');
  if (item.quantity < (selected.min_quantity ?? 1)) {
    throw new HttpError(409,'Mẫu ' + item.sku_name + ' cần mua ít nhất ' + selected.min_quantity + ' sản phẩm.');
  }
  const tier = selected.tiers?.findLast(t => item.quantity >= t.min_quantity);
  return Number(tier?.price_cny ?? selected.price_cny ?? product.price_cny);
}
