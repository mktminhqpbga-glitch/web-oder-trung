import { defaultPaymentConfig } from './checkoutStore.js';
import { withCommerce } from './commerceStore.js';
import { HttpError } from './httpError.js';

const orderFormats = new Set(['{prefix}-{seq}', '{seq}-{prefix}']);

function validateConfig(input, current) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new HttpError(400, 'Cấu hình phải là đối tượng JSON.');
  }
  const settings = { ...current };
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(defaultPaymentConfig, key) || typeof value !== typeof defaultPaymentConfig[key]) {
      throw new HttpError(400, `Trường cấu hình không hợp lệ: ${key}.`);
    }
    settings[key] = typeof value === 'string' ? value.trim() : value;
  }
  const {
    order_prefix: prefix, order_format: format, order_padding: padding,
    bank_bin: bin, bank_name: bank, account_number: account, account_name: holder,
    transfer_content_template: template,
  } = settings;
  if (!/^[A-Z][A-Z0-9]{0,7}$/.test(prefix) || !orderFormats.has(format) ||
      !Number.isInteger(padding) || padding < 3 || padding > 12) {
    throw new HttpError(400, 'Tiền tố, mẫu hoặc độ dài số thứ tự của mã đơn không hợp lệ.');
  }
  if ((bin && !/^\d{6}$/.test(bin)) || (account && !/^\d{4,19}$/.test(account)) ||
      [bank, holder].some((value) => value.length > 100 || /[\x00-\x1f\x7f]/.test(value))) {
    throw new HttpError(400, 'Thông tin tài khoản nhận tiền không hợp lệ.');
  }
  if (settings.bank_transfer && !(bin && bank && account && holder)) {
    throw new HttpError(400, 'Cần tên ngân hàng, BIN, số tài khoản và chủ tài khoản để bật chuyển khoản.');
  }
  const sampleCode = format.replace('{prefix}', prefix).replace('{seq}', '0'.repeat(padding));
  if (!/^[A-Z0-9 -]*\{order_code\}[A-Z0-9 -]*$/.test(template) ||
      template.replace('{order_code}', sampleCode).length > 25) {
    throw new HttpError(400, 'Mẫu nội dung phải chứa {order_code} và cho ra tối đa 25 ký tự VietQR.');
  }
  return settings;
}

export async function requireAdmin(db, session) {
  const user = session.userId ? await db.getUser(session.userId) : null;
  if (user?.role !== 'admin') throw new HttpError(403, 'Cần tài khoản quản trị đã liên kết.');
}

export function paymentOptions() {
  return withCommerce(async (db) => {
    const { pay_later, bank_transfer } = await db.getPaymentConfig();
    return { pay_later, bank_transfer };
  });
}

export function adminPaymentConfig(session, input) {
  return withCommerce(async (db) => {
    await requireAdmin(db, session);
    const current = await db.getPaymentConfig(input === undefined ? undefined : 'write');
    return input === undefined ? current : db.savePaymentConfig(validateConfig(input, current));
  });
}

export async function nextOrderCode(db) {
  const settings = await db.getPaymentConfig();
  const number = String(await db.nextOrderNumber()).padStart(settings.order_padding, '0');
  return settings.order_format.replace('{prefix}', settings.order_prefix).replace('{seq}', number);
}
