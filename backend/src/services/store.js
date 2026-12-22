import { randomUUID } from 'node:crypto';

import { pool } from '../config/database.js';
import { needsProductReview } from './productData.js';

const productFields = `id, source_url, platform, category, title_cn, title_vi, description_cn,
  description_vi, price_cny, created_at, localized_at, images_json AS images, skus_json AS skus,
  skus_vi_json, image_cn_warnings_json, source_type, is_active, crawl_info_json`;

const catalogFields = ['title_vi', 'description_vi', 'category', 'price_cny', 'is_active'];

const postgresStore = {
  async listProductReviews(offset, client) {
    return (await client.query(
      `SELECT ${productFields} FROM products
       WHERE (crawl_info_json @> '{"fallback_used":true}' OR crawl_info_json @> '{"blocked_or_unfetchable":true}')
         AND crawl_info_json->>'reviewed_at' IS NULL
       ORDER BY created_at, id LIMIT 21 OFFSET $1`, [offset])).rows;
  },

  async reviewProduct(product, client) {
    const { id, title_vi, price_cny, images, skus, image_cn_warnings_json, crawl_info_json } = product;
    return (await client.query(
      `UPDATE products SET title_vi=$2, price_cny=$3, images_json=$4, skus_json=$5,
          skus_vi_json=$5, image_cn_warnings_json=$6, crawl_info_json=$7
       WHERE id=$1 RETURNING ${productFields}`,
      [id, title_vi, price_cny, JSON.stringify(images), JSON.stringify(skus),
        JSON.stringify(image_cn_warnings_json), JSON.stringify(crawl_info_json)])).rows[0];
  },
  async saveProduct(product, client = pool, insertOnly = false) {
    const conflict = insertOnly ? 'DO NOTHING' : `DO UPDATE SET
         platform = EXCLUDED.platform, category = EXCLUDED.category,
         title_cn = EXCLUDED.title_cn,
         title_vi = CASE WHEN products.localized_at IS NULL THEN EXCLUDED.title_vi ELSE products.title_vi END,
         price_cny = EXCLUDED.price_cny, images_json = EXCLUDED.images_json, skus_json = EXCLUDED.skus_json,
         description_cn = COALESCE(NULLIF(EXCLUDED.description_cn, ''), products.description_cn),
         source_type = EXCLUDED.source_type, is_active = EXCLUDED.is_active,
         crawl_info_json = EXCLUDED.crawl_info_json, image_cn_warnings_json = EXCLUDED.image_cn_warnings_json`;
    const { rows: [row] } = await client.query(
      `INSERT INTO products (
         source_url, platform, category, title_cn, title_vi, price_cny, images_json, skus_json,
         description_cn, image_cn_warnings_json, source_type, is_active, crawl_info_json
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       ON CONFLICT (source_url) ${conflict}
       RETURNING ${productFields}`,
      [
        product.source_url, product.platform, product.category, product.title_cn, product.title_vi,
        product.price_cny, JSON.stringify(product.images), JSON.stringify(product.skus),
        product.description_cn ?? '', JSON.stringify(product.image_cn_warnings_json ?? []),
        product.source_type ?? 'admin_catalog', product.is_active ?? true, JSON.stringify(product.crawl_info_json ?? {}),
      ],
    );
    return row;
  },

  async findProduct({ id, sourceUrl }, client = pool, update = false) {
    const { rows: [row] } = await client.query(
      `SELECT ${productFields} FROM products
       WHERE ($1::uuid IS NOT NULL AND id = $1) OR ($1::uuid IS NULL AND source_url = $2)
       ${update ? 'FOR UPDATE' : ''}`,
      [id ?? null, sourceUrl ?? null],
    );
    return row;
  },

  async listCatalog({ category, term, limit, offset, includeInactive, sort }, client) {
    const { rows } = await client.query(
      `SELECT ${productFields} FROM products
       WHERE ($5::boolean OR is_active) AND source_type = 'admin_catalog'
         AND ($1::text IS NULL OR category = $1)
         AND ($2::text = '' OR strpos(lower(concat_ws(' ', title_vi, title_cn, description_vi, description_cn)), lower($2)) > 0)
       ORDER BY CASE WHEN $6='price_asc' THEN price_cny END,
                CASE WHEN $6='price_desc' THEN price_cny END DESC,
                created_at DESC, id DESC LIMIT $3 OFFSET $4`,
      [category, term, limit, offset, includeInactive, sort],
    );
    return rows;
  },

  async updateCatalog(product, client) {
    const { rows: [row] } = await client.query(
      `UPDATE products SET title_vi = $2, description_vi = $3, category = $4, price_cny = $5, is_active = $6
       WHERE id = $1 AND source_type = 'admin_catalog' RETURNING ${productFields}`,
      [product.id, ...catalogFields.map((field) => product[field])],
    );
    return row;
  },
  async publishLocalizedProduct(draft, client) {
    const { rows: [row] } = await client.query(
      `INSERT INTO products (
         source_url, platform, category, price_cny, title_cn, description_cn, skus_json, images_json,
         title_vi, description_vi, skus_vi_json, image_cn_warnings_json, localized_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, now())
       ON CONFLICT (source_url) DO UPDATE SET
         category = EXCLUDED.category, description_cn = EXCLUDED.description_cn,
         title_vi = EXCLUDED.title_vi, description_vi = EXCLUDED.description_vi,
         skus_vi_json = EXCLUDED.skus_vi_json, images_json = EXCLUDED.images_json,
         image_cn_warnings_json = EXCLUDED.image_cn_warnings_json, localized_at = EXCLUDED.localized_at
       RETURNING id`,
      [
        draft.source_url, draft.platform, draft.category, draft.price_cny, draft.title_cn,
        draft.description_cn, JSON.stringify(draft.skus_json), JSON.stringify(draft.images_json),
        draft.title_vi, draft.description_vi, JSON.stringify(draft.skus_vi_json),
        JSON.stringify(draft.image_cn_warnings_json),
      ],
    );
    return row.id;
  },

  async findProducts(ids, client) {
    const { rows } = await client.query(
      `SELECT id, price_cny, source_type, is_active, title_vi, title_cn, source_url, crawl_info_json, skus_json AS skus
       FROM products WHERE id = ANY($1::uuid[]) ORDER BY id FOR SHARE`,
      [ids],
    );
    return rows;
  },
};

const productsByUrl = new Map();
const productsById = new Map();

function saveMemoryProduct(row) {
  productsByUrl.set(row.source_url, row);
  productsById.set(row.id, row);
  return row;
}

const memoryStore = {
  listProductReviews(offset) {
    return [...productsById.values()].filter(needsProductReview)
      .sort((a,b) => a.created_at.localeCompare(b.created_at) || a.id.localeCompare(b.id))
      .slice(offset, offset + 21);
  },
  reviewProduct: saveMemoryProduct,
  saveProduct(product, _client, insertOnly = false) {
    const previous = productsByUrl.get(product.source_url);
    if (insertOnly && previous) return undefined;
    const row = {
      description_cn: '',
      description_vi: '',
      skus_vi_json: [],
      localized_at: null,
      source_type: 'admin_catalog',
      is_active: true,
      crawl_info_json: {},
      image_cn_warnings_json: [],
      ...previous,
      ...product,
      title_vi: previous?.localized_at ? previous.title_vi : product.title_vi,
      description_cn: product.description_cn || previous?.description_cn || '',
      id: previous?.id ?? randomUUID(),
      created_at: previous?.created_at ?? product.created_at ?? new Date().toISOString(),
    };
    return saveMemoryProduct(row);
  },

  findProduct({ id, sourceUrl }) {
    return id ? productsById.get(id) : productsByUrl.get(sourceUrl);
  },

  listCatalog({ category, term, limit, offset, includeInactive, sort }) {
    const direction = sort === 'price_asc' ? 1 : sort === 'price_desc' ? -1 : 0;
    return [...productsById.values()]
      .filter((row) => (includeInactive || row.is_active) &&
        row.source_type === 'admin_catalog' && (!category || row.category === category))
      .filter((row) => [row.title_vi, row.title_cn, row.description_vi, row.description_cn].join(' ')
        .toLowerCase().includes(term.toLowerCase()))
      .sort((a, b) => direction * (a.price_cny - b.price_cny) || b.created_at.localeCompare(a.created_at) || b.id.localeCompare(a.id))
      .slice(offset, offset + limit);
  },

  updateCatalog(product) {
    const row = productsById.get(product.id);
    if (row?.source_type !== 'admin_catalog') return undefined;
    const patch = Object.fromEntries(catalogFields.map((field) => [field, product[field]]));
    return saveMemoryProduct({ ...row, ...patch });
  },

  publishLocalizedProduct(draft) {
    const previous = productsByUrl.get(draft.source_url);
    const row = {
      source_url: draft.source_url,
      platform: draft.platform,
      title_cn: draft.title_cn,
      price_cny: Number(draft.price_cny),
      skus: draft.skus_json,
      id: randomUUID(),
      created_at: new Date().toISOString(),
      ...previous,
      category: draft.category,
      description_cn: draft.description_cn,
      title_vi: draft.title_vi,
      description_vi: draft.description_vi,
      skus_vi_json: draft.skus_vi_json,
      images: draft.images_json,
      image_cn_warnings_json: draft.image_cn_warnings_json,
      localized_at: new Date().toISOString(),
      source_type: previous?.source_type ?? 'admin_catalog',
      is_active: previous?.is_active ?? true,
      crawl_info_json: previous?.crawl_info_json ?? {},
    };
    return saveMemoryProduct(row).id;
  },

  findProducts(ids) {
    return ids.map((id) => productsById.get(id)).filter(Boolean);
  },
};

if (!pool) {
  const fixtures = [
    ['https://detail.1688.com/offer/123456789.html', '1688', 'accessories', '帆布购物袋', 'Túi canvas hằng ngày', 29.90],
    ['https://item.taobao.com/item.htm?id=74100002', 'taobao', 'home_living', '陶瓷杯', 'Cốc gốm men cát', 38],
    ['https://detail.tmall.com/item.htm?id=74100003', 'tmall', 'electronics', '无线耳机', 'Tai nghe không dây', 129],
    ['https://item.taobao.com/item.htm?id=74100004', 'taobao', 'fashion', '斜挎包', 'Túi đeo chéo màu rượu vang', 79],
  ];
  fixtures.forEach(([source_url, platform, category, title_cn, title_vi, price_cny], index) => {
    memoryStore.saveProduct({
      source_url, platform, category, title_cn, title_vi, price_cny, images: [], skus: [],
      created_at: new Date(Date.now() - index).toISOString(),
    });
  });
}

export const store = pool ? postgresStore : memoryStore;
