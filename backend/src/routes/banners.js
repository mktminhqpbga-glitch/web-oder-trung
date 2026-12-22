import { Router } from 'express';
import { sessionMiddleware } from '../middleware/session.js';
import * as controller from '../controllers/bannerController.js';

export const bannerRoutes=Router();
bannerRoutes.get('/banners',controller.publicBanners);
bannerRoutes.use('/admin/banners',sessionMiddleware);
bannerRoutes.use('/admin/banner-topics',sessionMiddleware);
bannerRoutes.get('/admin/banners',controller.list);
bannerRoutes.post('/admin/banners',controller.save);
bannerRoutes.post('/admin/banners/reorder',controller.reorder);
bannerRoutes.patch('/admin/banners/:id',controller.save);
bannerRoutes.delete('/admin/banners/:id',controller.remove);
bannerRoutes.get('/admin/banner-topics',controller.topics);
bannerRoutes.post('/admin/banner-topics',controller.createTopic);
bannerRoutes.get('/admin/banner-topics/:id',controller.topic);
bannerRoutes.post('/admin/banner-topics/:id/retry',controller.retryTopic);
bannerRoutes.post('/admin/banner-topics/:id/apply',controller.applyTopic);
