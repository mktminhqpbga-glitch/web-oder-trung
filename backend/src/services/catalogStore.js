import { store } from './store.js';

export const defaultCategories = [
  ['general', 'Tổng hợp'], ['fashion', 'Thời trang'], ['home_living', 'Nhà cửa & đời sống'],
  ['accessories', 'Phụ kiện'], ['electronics', 'Điện tử'], ['mother_baby', 'Mẹ & bé'],
].map(([slug, name]) => ({ slug, name, is_active: true }));

function ownerKey({ userId, cookieSessionId }) {
  return userId ? `user:${userId}` : `cookie:${cookieSessionId}`;
}

export function postgresCatalog(client) {
  return {
    async categories() {
      return (await client.query('SELECT * FROM catalog_categories ORDER BY slug')).rows;
    },
    async getCategory(slug) {
      return (await client.query('SELECT * FROM catalog_categories WHERE slug = $1', [slug])).rows[0];
    },
    async saveCategory(row, create) {
      const sql = create
        ? 'INSERT INTO catalog_categories (slug, name, is_active) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING RETURNING *'
        : 'UPDATE catalog_categories SET name = $2, is_active = $3 WHERE slug = $1 RETURNING *';
      return (await client.query(sql, [row.slug, row.name, row.is_active])).rows[0];
    },
    findCatalogProduct: (criteria, update) => store.findProduct(criteria, client, update),
    saveCatalogProduct: (product, insertOnly) => store.saveProduct(product, client, insertOnly),
    listCatalog: (query) => store.listCatalog(query, client),
    updateCatalog: (product) => store.updateCatalog(product, client),
    listProductReviews: (offset) => store.listProductReviews(offset, client),
    async customerLinks(session, offset) {
      return (await client.query(
        `SELECT p.id,p.source_url,p.platform,p.title_vi,p.price_cny,p.crawl_info_json
         FROM customer_link_access a JOIN products p ON a.product_id=p.id
         WHERE a.owner_key=$1 AND p.source_type='customer_link' AND p.is_active
         ORDER BY p.created_at DESC, p.id DESC LIMIT 11 OFFSET $2`, [ownerKey(session), offset])).rows;
    },
    reviewProduct: (product) => store.reviewProduct(product, client),
    async grantedProducts(session, ids) {
      const { rows } = await client.query(
        'SELECT product_id FROM customer_link_access WHERE owner_key = $1 AND product_id = ANY($2::uuid[])',
        [ownerKey(session), ids],
      );
      return new Set(rows.map((row) => row.product_id));
    },
    async grantProduct(session, productId) {
      await client.query(
        `INSERT INTO customer_link_access (product_id, owner_key, user_id, cookie_session_id)
         VALUES ($1, $2, $3, $4) ON CONFLICT (owner_key, product_id) DO NOTHING`,
        [productId, ownerKey(session), session.userId, session.userId ? null : session.cookieSessionId],
      );
    },
    async moveProductGrants(guest, account) {
      await client.query(
        `INSERT INTO customer_link_access (product_id, owner_key, user_id)
         SELECT product_id, $2, $3 FROM customer_link_access WHERE owner_key = $1
         ON CONFLICT (owner_key, product_id) DO NOTHING`,
        [ownerKey(guest), ownerKey(account), account.userId],
      );
      await client.query('DELETE FROM customer_link_access WHERE owner_key = $1', [ownerKey(guest)]);
    },
  };
}

export function memoryCatalog({ productGrants, categories }) {
  return {
    categories: () => [...categories.values()].sort((a, b) => a.slug.localeCompare(b.slug)),
    getCategory: (slug) => categories.get(slug),
    saveCategory(row, create) {
      if (categories.has(row.slug) === create) return undefined;
      categories.set(row.slug, row);
      return row;
    },
    findCatalogProduct: (criteria) => store.findProduct(criteria),
    saveCatalogProduct: (product, insertOnly) => store.saveProduct(product, undefined, insertOnly),
    listCatalog: (query) => store.listCatalog(query),
    updateCatalog: (product) => store.updateCatalog(product),
    listProductReviews: (offset) => store.listProductReviews(offset),
    customerLinks(session, offset) {
      const ids = productGrants.get(ownerKey(session)) ?? new Set();
      return [...ids].map(id => store.findProduct({id})).filter(p => p?.is_active && p.source_type === 'customer_link')
        .sort((a,b) => b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id)).slice(offset, offset + 11);
    },
    reviewProduct: (product) => store.reviewProduct(product),
    grantedProducts(session, ids) {
      const grants = productGrants.get(ownerKey(session));
      return new Set(ids.filter((id) => grants?.has(id)));
    },
    grantProduct(session, productId) {
      const key = ownerKey(session);
      productGrants.set(key, new Set([...(productGrants.get(key) ?? []), productId]));
    },
    moveProductGrants(guest, account) {
      const key = ownerKey(guest);
      const grants = productGrants.get(key);
      if (!grants) return;
      const accountKey = ownerKey(account);
      productGrants.set(accountKey, new Set([...(productGrants.get(accountKey) ?? []), ...grants]));
      productGrants.delete(key);
    },
  };
}
