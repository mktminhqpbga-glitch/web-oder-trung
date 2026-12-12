import assert from 'node:assert/strict';
import { test } from 'node:test';
import { calculatePricing } from '../src/services/pricingService.js';
import { inspectOrderLedger } from '../src/services/reconciliationService.js';

test('pricing rounds CNY and fees to VND against exact integer arithmetic', () => {
  const halfUp = (numerator, denominator) => (numerator + denominator / 2n) / denominator;
  for (const [cents, quantity, rateUnits, feeUnits] of [
    [2990n, 2n, 35000000n, 50000n],
    [1n, 1n, 500000n, 50000n], // Half a dong: round the subtotal and fee independently.
    [1n, 2147483647n, 35000000n, 50000n],
    [12345678901n, 1n, 987654321n, 12345n],
    [9999999999999n, 1n, 1n, 0n],
  ]) {
    const subtotal = cents * quantity * rateUnits;
    const subtotalVnd = halfUp(subtotal, 1000000n);
    const feeVnd = halfUp(subtotal * feeUnits, 1000000000000n);
    assert.deepEqual(calculatePricing({
      price_cny: (Number(cents) / 100).toFixed(2), quantity: Number(quantity),
      exchange_rate: (Number(rateUnits) / 10000).toFixed(4), service_fee_percent: (Number(feeUnits) / 10000).toFixed(4),
    }), { total_cny: Number(cents * quantity) / 100, service_fee_vnd: Number(feeVnd), total_vnd: Number(subtotalVnd + feeVnd) });
  }
  for (const price of ['NaN', 'Infinity', -1, 0.001, '10000000000000']) {
    assert.throws(() => calculatePricing({ price_cny: price, quantity: 1, exchange_rate: 3500, service_fee_percent: 5 }), RangeError);
  }
});

test('reconciliation flags financial corruption and stays a pure comparison', () => {
  const order = { total_cny: '68.24', exchange_rate: '3500', service_fee: '11942', total_vnd: '250782',
    paid_amount_vnd: '250782', refunded_amount_vnd: '125391', payment_status: 'paid', status: 'delivered' };
  const items = [{ id: 'line', quantity: 2, unit_price_cny: '34.12' }];
  const payments = [{ id: 'payment', amount_vnd: '250782', method: 'wallet', status: 'completed', user_id: 'payer' }];
  const refunds = [{ id: 'refund', payment_id: 'payment', return_request_id: 'return', amount_vnd: '125391', method: 'wallet' }];
  const returns = [{ id: 'return', order_item_id: 'line', status: 'refunded', quantity: 1 }];
  const original = JSON.stringify({ order, items, payments, refunds, returns });
  assert.equal(inspectOrderLedger(order, items, payments, refunds, returns, []).consistent, true);
  const corrupted = inspectOrderLedger({ ...order, paid_amount_vnd: '250781' }, items, payments,
    [{ ...refunds[0], amount_vnd: '125392', method: 'manual' }], returns, []);
  assert.ok(corrupted.issues.some((row) => row.code === 'COLLECTED_MISMATCH'));
  assert.ok(corrupted.issues.some((row) => row.code === 'REFUNDED_MISMATCH'));
  assert.ok(corrupted.issues.some((row) => row.code === 'REFUND_PAYMENT_MISMATCH'));
  assert.ok(corrupted.issues.some((row) => row.code === 'REFUND_ITEM_LIMIT'));
  assert.equal(inspectOrderLedger({ ...order, total_vnd: 'NaN' }, items, payments, refunds, returns, []).issues[0].code, 'INVALID_MONEY');
  assert.equal(JSON.stringify({ order, items, payments, refunds, returns }), original);
});
