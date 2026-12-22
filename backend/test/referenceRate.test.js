import assert from 'node:assert/strict';
import { test } from 'node:test';
import { referenceRate } from '../src/services/referenceRate.js';

test('reference CNY quote returns source and timestamp without writing shop rates', async () => {
  const response = { base_code:'CNY', rates:{VND:3912}, time_last_update_unix:1704067200 };
  const result = await referenceRate(async url => {
    assert.equal(url,'https://open.er-api.com/v6/latest/CNY');
    return Response.json(response);
  });
  assert.equal(result.rate,3912);
  assert.equal(result.updated,'2024-01-01T00:00:00.000Z');
  assert.ok(result.source.includes('er-api.com'));
  await assert.rejects(referenceRate(async () => Response.json({})), {status:502});
});
