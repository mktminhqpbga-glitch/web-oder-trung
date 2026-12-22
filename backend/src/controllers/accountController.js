import { freshGuestSession, setSessionCookie } from '../middleware/session.js';
import { authenticate, checkAuthLimit } from '../services/accountService.js';
import { withCommerce } from '../services/commerceStore.js';

export const signIn =
  (register = false) =>
  async (req, res) => {
    await checkAuthLimit(req.ip, req.body?.email);
    const result = await authenticate(req.shopSession, req.body, register);
    setSessionCookie(res, { ...req.shopSession, userId: result.user_id });
    res.status(register ? 201 : 200).json(result);
  };

export async function signOut(req, res) {
  if (req.shopSession.userId) await withCommerce((db) => db.revokeSession(req.shopSession));
  setSessionCookie(res, freshGuestSession());
  res.json({ user_id: null });
}
