import * as banners from '../services/bannerService.js';
import { wakeBannerWorker } from '../services/bannerWorker.js';

export const publicBanners=async (req,res)=>res.set('Cache-Control','no-store').json(await banners.customerBanners(req.query));
export const list=async (req,res)=>res.set('Cache-Control','no-store').json(await banners.adminBanners(req.shopSession));
export const save=async (req,res)=>res.status(req.params.id?200:201).json(await banners.saveBanner(req.shopSession,req.params.id,req.body));
export const remove=async (req,res)=>res.json(await banners.deleteBanner(req.shopSession,req.params.id,req.body));
export const reorder=async (req,res)=>res.json(await banners.reorderBanners(req.shopSession,req.body));
export const topics=async (req,res)=>res.set('Cache-Control','no-store').json(await banners.listBannerTopics(req.shopSession,req.query));
export const topic=async (req,res)=>res.set('Cache-Control','no-store').json(await banners.getBannerTopic(req.shopSession,req.params.id));
export async function createTopic(req,res) {
  const result=await banners.createBannerTopic(req.shopSession,req.body);
  res.status(result.replayed?200:202).json(result); wakeBannerWorker();
}
export async function retryTopic(req,res) {
  res.status(202).json(await banners.retryBannerTopic(req.shopSession,req.params.id)); wakeBannerWorker();
}
export const applyTopic=async (req,res)=>{
  const result=await banners.applyBannerTopic(req.shopSession,req.params.id,req.body);
  res.status(result.replayed?200:201).json(result);
};
