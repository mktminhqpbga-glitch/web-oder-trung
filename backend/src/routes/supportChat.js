import { Router } from 'express';

import { getChat, getSupportChats, getSupportMessages, postMessage, postSupportReply } from '../controllers/supportChatController.js';
import { sessionMiddleware } from '../middleware/session.js';

export const supportChatRoutes = Router();
supportChatRoutes.use(sessionMiddleware);
supportChatRoutes.get('/chat', getChat);
supportChatRoutes.post('/chat/messages', postMessage);
supportChatRoutes.get('/admin/chats', getSupportChats);
supportChatRoutes.get('/admin/chats/:id/messages', getSupportMessages);
supportChatRoutes.post('/admin/chats/:id/messages', postSupportReply);
