import { randomBytes } from 'node:crypto';
import { Router } from 'express';
import { sessionMiddleware, setSessionCookie } from '../middleware/session.js';
import { authenticate } from '../services/accounts.js';
import { withCommerce } from '../services/commerceStore.js';

export const accountRoutes = Router();
accountRoutes.use(sessionMiddleware);
for (const mode of ['register','login']) {
  accountRoutes.post('/'+mode, async (req,res) => {
    const result = await authenticate(req.shopSession, req.body, mode === 'register');
    setSessionCookie(res, {cookieSessionId:randomBytes(32).toString('hex'),userId:result.user_id});
    res.status(mode === 'register' ? 201 : 200).json(result);
  });
}
accountRoutes.post('/logout', async (req,res) => {
  if (req.shopSession.userId) await withCommerce(db => db.revoke(req.shopSession.cookieSessionId));
  setSessionCookie(res,{cookieSessionId:randomBytes(32).toString('hex'),userId:null});
  res.json({user_id:null});
});
