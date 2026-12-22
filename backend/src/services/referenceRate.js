import { HttpError } from './httpError.js';

// Keep reference data independent of applied rates, even if a response is stale.
export async function referenceRate(request = fetch) {
  const source = 'https://open.er-api.com/v6/latest/CNY';
  try {
    const response = await request(source, { redirect: 'error', signal: AbortSignal.timeout(4000) });
    if (!response.ok) throw new Error();
    const data = await response.json();
    if (data.base_code !== 'CNY' || !Number.isFinite(data.rates?.VND) || data.rates.VND <= 0 ||
        !Number.isSafeInteger(data.time_last_update_unix)) throw new Error();
    return { source, rate: data.rates.VND, updated: new Date(data.time_last_update_unix * 1000).toISOString() };
  } catch {
    throw new HttpError(502, 'Chưa lấy được tỷ giá tham khảo. Tỷ giá áp dụng vẫn giữ nguyên.');
  }
}
