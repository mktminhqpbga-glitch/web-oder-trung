import Decimal from 'decimal.js';

const Money = Decimal.clone({ precision: 40 });
const maxCny = '9999999999999.99';
const maxVnd = '999999999999999';

function amount(value, name) {
  if (
    (typeof value !== 'number' && typeof value !== 'string' && !Money.isDecimal(value)) ||
    (typeof value === 'string' && !/^\d+(?:\.\d+)?$/.test(value))
  ) {
    throw new RangeError(`${name} phải là số không âm.`);
  }
  const decimal = new Money(value);
  if (!decimal.isFinite() || decimal.lt(0)) {
    throw new RangeError(`${name} phải là số không âm.`);
  }
  return decimal;
}

export function calculatePricing({ price_cny, quantity, exchange_rate, service_fee_percent }) {
  const unitPrice = amount(price_cny, 'price_cny');
  const rate = amount(exchange_rate, 'exchange_rate');
  const feePercent = amount(service_fee_percent, 'service_fee_percent');
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 2147483647) {
    throw new RangeError('quantity phải là số nguyên dương trong phạm vi PostgreSQL integer.');
  }
  if (unitPrice.decimalPlaces() > 2 || unitPrice.gt(maxCny)) {
    throw new RangeError('price_cny phải nằm trong phạm vi numeric(15, 2).');
  }
  if (rate.isZero() || rate.decimalPlaces() > 4 || rate.gt('99999999.9999')) {
    throw new RangeError('exchange_rate phải dương và nằm trong phạm vi numeric(12, 4).');
  }

  const cny = unitPrice.times(quantity);
  const subtotalVnd = cny.times(rate);
  const serviceFeeVnd = subtotalVnd.times(feePercent).div(100).toDecimalPlaces(0);
  const totalVnd = subtotalVnd.toDecimalPlaces(0).plus(serviceFeeVnd);
  if (cny.gt(maxCny) || totalVnd.gt(maxVnd)) {
    throw new RangeError('Tổng tiền vượt phạm vi lưu trữ.');
  }

  return {
    total_cny: cny.toNumber(),
    service_fee_vnd: serviceFeeVnd.toNumber(),
    total_vnd: totalVnd.toNumber(),
  };
}
