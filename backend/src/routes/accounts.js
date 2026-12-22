import { Router } from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import { signIn, signOut } from '../controllers/accountController.js';

export const accountRoutes = Router();
accountRoutes.use(sessionMiddleware);
accountRoutes.post('/register', signIn(true));
accountRoutes.post('/login', signIn());
accountRoutes.post('/logout', signOut);
