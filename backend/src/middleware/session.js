import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import { config } from '../config/env.js';
import { HttpError } from '../services/httpError.js';
import { withCommerce } from '../services/commerceStore.js';

const cookieName = 'cookie_session_id';
const maxAge = 30 * 24 * 60 * 60;
const sessionKey = config.sessionCookieSecret || randomBytes(32);
const sessionIdPattern = /^[a-f0-9]{64}$/;
export const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

function signature(key, purpose, data) {
  return createHmac('sha256', key).update(`${purpose}:${data}`).digest('hex');
}

function constantEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

function readSession(header) {
  const value = header?.split(';').map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1);
  if (!value) return null;
  const [id, user, expiry, mac, ...extra] = value.split('.');
  if (
    extra.length || !sessionIdPattern.test(id) ||
    (user !== '-' && !uuidPattern.test(user ?? '')) ||
    !/^\d{10}$/.test(expiry ?? '') || Number(expiry) <= Math.floor(Date.now() / 1000) ||
    !constantEqual(mac, signature(sessionKey, 'session', `${id}.${user}.${expiry}`))
  ) return null;
  return { cookieSessionId: id, userId: user === '-' ? null : user };
}

export function setSessionCookie(res, session) {
  const expiry = Math.floor(Date.now() / 1000) + maxAge;
  const data = `${session.cookieSessionId}.${session.userId ?? '-'}.${expiry}`;
  const cookie = `${cookieName}=${data}.${signature(sessionKey, 'session', data)}`;
  res.append('Set-Cookie', `${cookie}; Path=/; Max-Age=${maxAge}; HttpOnly; SameSite=Lax` +
    (config.sessionCookieSecure ? '; Secure' : ''));
}

export function freshGuestSession() {
  return { cookieSessionId: randomBytes(32).toString('hex'), userId: null };
}

export async function sessionMiddleware(req, res, next) {
  res.set('Cache-Control', 'no-store');
  // Several mounted routers share this middleware; validate/issue one session per request.
  if (req.shopSession) return next();
  req.shopSession = readSession(req.get('Cookie'));
  if (req.shopSession?.userId && await withCommerce((db) => db.sessionRevoked(req.shopSession))) req.shopSession = null;
  if (!req.shopSession) {
    req.shopSession = freshGuestSession();
    setSessionCookie(res, req.shopSession);
  }
  next();
}

export function accountLinkChallenge(session) {
  return signature(sessionKey, 'account-link-challenge', session.cookieSessionId);
}

export function verifyAccountLink(session, body) {
  if (!config.accountLinkSecret) throw new HttpError(503, 'Chưa cấu hình xác thực liên kết tài khoản.');
  const userId = typeof body?.user_id === 'string' ? body.user_id.toLowerCase() : '';
  const token = typeof body?.token === 'string' ? body.token : '';
  const [expiry, mac, ...extra] = token.split('.');
  const now = Math.floor(Date.now() / 1000);
  const challenge = accountLinkChallenge(session);
  if (
    !uuidPattern.test(userId) || extra.length || !/^\d{10}$/.test(expiry ?? '') ||
    Number(expiry) <= now || Number(expiry) > now + 300 ||
    !constantEqual(mac, signature(config.accountLinkSecret, 'account-link', `${userId}.${expiry}.${challenge}`))
  ) throw new HttpError(401, 'Bằng chứng đăng nhập không hợp lệ hoặc đã hết hạn.');
  return userId;
}

export function verifyPaymentConfirmation(value) {
  if (!config.paymentConfirmationSecret || !constantEqual(value, config.paymentConfirmationSecret)) {
    throw new HttpError(403, 'Cần quyền xác nhận thanh toán.');
  }
}
