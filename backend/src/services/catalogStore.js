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
    saveLink: (url) => client.query(
      'INSERT INTO customer_link_inbox (source_url) VALUES ($1) ON CONFLICT (source_url) DO UPDATE SET submitted_at=now()', [url]),
    async inbox() {
      return (await client.query(`SELECT i.*, p.id, p.title_vi FROM customer_link_inbox i
        LEFT JOIN products p USING (source_url) ORDER BY submitted_at DESC LIMIT 50`)).rows;
    },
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

export function memoryCatalog({ productGrants, categories, links }) {
  return {
    saveLink(url) {
      links.delete(url);
      links.set(url, new Date().toISOString());
    },
    inbox: () => [...links].reverse().slice(0, 50).map(([source_url, submitted_at]) => {
      const product = store.findProduct({ sourceUrl: source_url });
      return { source_url, submitted_at, id: product?.id, title_vi: product?.title_vi };
    }),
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
