import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { withCommerce } from './commerceStore.js';
import { mergeCartInTransaction } from './cartService.js';
import { HttpError } from './httpError.js';
import { optionalText } from './orderService.js';

const derive = promisify(scrypt);
const dummyHash = 'scrypt$16384$8$1$' + '0'.repeat(32) + '$' + '0'.repeat(128);

export function passwordValue(value) {
  if (
    typeof value !== 'string' ||
    value.length < 12 ||
    value.length > 128 ||
    Buffer.byteLength(value) > 512
  ) {
    throw new HttpError(400, 'Mật khẩu cần từ 12 đến 128 ký tự.');
  }
  return value;
}

export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = await derive(passwordValue(password), salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
    maxmem: 64 * 1024 * 1024,
  });
  return `scrypt$16384$8$1$${salt}$${hash.toString('hex')}`;
}

async function verifyPassword(password, encoded) {
  const valid = /^scrypt\$16384\$8\$1\$[a-f0-9]{32}\$[a-f0-9]{128}$/.test(encoded ?? '');
  const [, , , , salt, expected] = (valid ? encoded : dummyHash).split('$');
  const actual = await derive(password, salt, 64, { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  return timingSafeEqual(actual, Buffer.from(expected, 'hex')) && valid;
}

function emailValue(value) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : '';
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new HttpError(400, 'Email không hợp lệ.');
  return email;
}

export async function checkAuthLimit(ip, email) {
  const digest = (value) => createHash('sha256').update(value).digest('hex');
  const account = typeof email === 'string' ? email.trim().toLowerCase().slice(0, 254) : '';
  const counts = await withCommerce(async (db) => [
    await db.authAttempt(digest('auth-ip:' + ip)),
    await db.authAttempt(digest('auth-account:' + ip + ':' + account)),
  ]);
  if (counts[0] > 120 || counts[1] > 10)
    throw new HttpError(429, 'Bạn đã thử nhiều lần. Hãy chờ 15 phút trước khi thử lại.');
}

function publicAccount(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

export async function authenticate(session, input, register = false) {
  if (session.userId) throw new HttpError(409, 'Hãy đăng xuất trước khi dùng tài khoản khác.');
  const email = emailValue(input?.email);
  const password = passwordValue(input?.password);
  if (input?.role != null && input.role !== 'customer')
    throw new HttpError(400, 'Không thể tự tạo quyền quản trị.');
  if (register) {
    const name = optionalText(input?.name, 'name', 100);
    if (!name) throw new HttpError(400, 'Cần tên tài khoản.');
    const hash = await hashPassword(password);
    return withCommerce(async (db) => {
      const user = await db.createAccount(name, email, hash);
      if (!user) throw new HttpError(409, 'Email đã được sử dụng. Hãy đăng nhập hoặc liên hệ hỗ trợ.');
      const cart = await mergeCartInTransaction(db, session, user.id, true);
      return { user: publicAccount(user), user_id: user.id, cart };
    });
  }
  const user = await withCommerce((db) => db.findAccount(email));
  if (!(await verifyPassword(password, user?.password_hash)))
    throw new HttpError(401, 'Email hoặc mật khẩu không đúng.');
  return withCommerce(async (db) => {
    const current = await db.findAccount(email);
    if (!current || current.password_hash !== user.password_hash)
      throw new HttpError(401, 'Thông tin đăng nhập đã thay đổi.');
    const cart = await mergeCartInTransaction(db, session, current.id, true);
    return { user: publicAccount(current), user_id: current.id, cart };
  });
}
