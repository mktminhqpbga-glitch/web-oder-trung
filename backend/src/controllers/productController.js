import { crawlProduct } from '../services/productService.js';

export async function postCrawl(req, res) {
  res.status(200).json(await crawlProduct(req.body?.url));
}
