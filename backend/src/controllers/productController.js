import {
  adminImportProduct, catalogProducts, customerPreview, patchCatalogProduct, productLinkOptions, readProduct,
  listProductReviews, reviewProduct, customerLinks,
} from '../services/productService.js';

export async function postCrawl(req, res) {
  res.json(await customerPreview(req.shopSession, req.body));
}

export async function getProductReviews(req, res) {
  res.set('Cache-Control', 'no-store').json(await listProductReviews(req.shopSession, req.query));
}

export async function getCustomerLinks(req, res) {
  res.set('Cache-Control', 'private, no-store').json(await customerLinks(req.shopSession, req.query));
}

export async function confirmProduct(req, res) {
  res.json(await reviewProduct(req.shopSession, req.params.id, req.body));
}

export async function listCatalog(req, res) {
  res.json(await catalogProducts(req.query));
}

export async function listAdminCatalog(req, res) {
  res.json(await catalogProducts(req.query, req.shopSession));
}

export async function getProduct(req, res) {
  res.json(await readProduct(req.shopSession, req.params.id));
}

export async function postAdminImport(req, res) {
  res.json(await adminImportProduct(req.shopSession, req.body));
}

export async function patchProduct(req, res) {
  res.json(await patchCatalogProduct(req.shopSession, req.params.id, req.body));
}

export async function getProductOptions(_req, res) {
  res.json(await productLinkOptions());
}

export async function getAdminProductConfig(req, res) {
  res.json(await productLinkOptions(req.shopSession));
}

export async function putAdminProductConfig(req, res) {
  res.json(await productLinkOptions(req.shopSession, req.body ?? null));
}
