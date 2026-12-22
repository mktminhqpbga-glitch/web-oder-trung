import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { withCommerce } from './commerceStore.js';
import { mergeCartInTransaction } from './cartService.js';
import { HttpError } from './httpError.js';

const derive = promisify(scrypt);
const salt = () => randomBytes(16).toString('hex');
const dummy = salt();
const attempts = new Map();

// Bound the number of simultaneous password hashes as well as attempts per login.
let running = 0;
async function hash(password, nonce) {
  if (running >= 4) throw new HttpError(429, 'Hệ thống đang bận. Vui lòng thử lại sau.');
  running++;
  try {
    return await derive(password, nonce, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 });
  } finally {
    running--;
  }
}

function throttle(login) {
  const now = Date.now();
  for (const [key, entry] of attempts) {
    if (entry.until <= now) attempts.delete(key);
  }
  const entry = attempts.get(login) ?? { count: 0, until: now + 600000 };
  if (++entry.count > 10 || attempts.size >= 10000) {
    throw new HttpError(429, 'Đã thử quá nhiều lần. Vui lòng thử lại sau 10 phút.');
  }
  attempts.set(login, entry);
}

export async function authenticate(session, input, register) {
  if (session.userId) throw new HttpError(409, 'Hãy đăng xuất trước khi đổi tài khoản.');
  const login = typeof input?.login === 'string' ? input.login.trim().toLowerCase() : '';
  const password = input?.password;
  if (!/^[a-z0-9][a-z0-9._-]{3,31}$/.test(login)) {
    throw new HttpError(400, 'Tên đăng nhập cần 4–32 ký tự gồm chữ Latin, số, dấu chấm, gạch dưới hoặc gạch ngang.');
  }
  if (typeof password !== 'string' || password.length < 12 || password.length > 128) {
    throw new HttpError(400, 'Mật khẩu cần từ 12 đến 128 ký tự.');
  }
  throttle(login);
  const user = register ? null : await withCommerce(db => db.findLogin(login));
  const nonce = register ? salt() : user?.password_hash.split(':')[0] ?? dummy;
  const digest = await hash(password, nonce);
  if (!register && (!user || !timingSafeEqual(digest, Buffer.from(user.password_hash.split(':')[1], 'hex')))) {
    throw new HttpError(401, 'Tên đăng nhập hoặc mật khẩu không đúng.');
  }

  const result = await withCommerce(async db => {
    const id = register ? await db.createCustomer(login, nonce + ':' + digest.toString('hex')) : user.id;
    if (!id) throw new HttpError(409, 'Tên đăng nhập đã được sử dụng.');
    const cart = await mergeCartInTransaction(db, session, id);
    const profile = await db.getRecipient(session);
    if (profile && !await db.getRecipient({ userId:id })) await db.saveRecipient({ userId:id }, profile);
    await db.claimGuestOrders(session.cookieSessionId, id);
    return { user_id:id, cart };
  });
  attempts.delete(login);
  return result;
}
