import { HttpError } from './httpError.js';

export function pagination(value, label, fallback, min = 0, max = 2147483647) {
  if (value === undefined) return fallback;
  if (typeof value !== 'string' || !/^\d+$/.test(value) || Number(value) < min || Number(value) > max) {
    throw new HttpError(400, `${label} phải là số nguyên từ ${min} đến ${max}.`);
  }
  return Number(value);
}
