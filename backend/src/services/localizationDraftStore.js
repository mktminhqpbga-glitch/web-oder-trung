import { randomUUID } from 'node:crypto';

import { pool } from '../config/database.js';
import { HttpError } from './httpError.js';
import { store } from './store.js';

export const draftStatuses = new Set([
  'pending_draft', 'processing', 'rescanning', 'review', 'published', 'retry_queued', 'failed',
]);

const waitingStatuses = new Set(['pending_draft', 'retry_queued']);
const runningStatuses = new Set(['processing', 'rescanning']);
const leaseMs = 120_000;
const eligible = `(
  draft_status IN ('pending_draft', 'retry_queued') OR
  (draft_status IN ('processing', 'rescanning') AND updated_at <= now() - interval '120 seconds')
)`;

const postgresDrafts = {
  async resetFailed(id) {
    try {
      const { rows: [row] } = await pool.query(
        `UPDATE localization_drafts SET draft_status = 'pending_draft', attempt_count = 0,
           retry_generation = retry_generation + 1, last_error = NULL, updated_at = clock_timestamp()
         WHERE id = $1 AND draft_status = 'failed' RETURNING *`, [id],
      );
      return row;
    } catch (error) {
      if (error.constraint === 'localization_drafts_active_source_idx') {
        throw new HttpError(409, 'URL nguồn đã có bản nháp đang chạy.');
      }
      throw error;
    }
  },
  async enqueue(drafts) {
    const { rows } = await pool.query(
      `INSERT INTO localization_drafts (
         product_id, source_url, platform, category, price_cny, title_cn, description_cn, skus_json,
         images_json, image_ocr_json, image_cn_warnings_json, remaining_fields_json, has_remaining_chinese
       )
       SELECT product_id, source_url, platform, category, price_cny, title_cn, description_cn, skus_json,
         images_json, image_ocr_json, image_cn_warnings_json, remaining_fields_json, has_remaining_chinese
       FROM jsonb_to_recordset($1::jsonb) AS draft(
         product_id uuid, source_url text, platform text, category text, price_cny numeric,
         title_cn text, description_cn text, skus_json jsonb, images_json jsonb, image_ocr_json jsonb,
         image_cn_warnings_json jsonb, remaining_fields_json jsonb, has_remaining_chinese boolean
       )
       ON CONFLICT (source_url)
         WHERE draft_status IN ('pending_draft', 'processing', 'rescanning', 'review', 'retry_queued')
       DO NOTHING
       RETURNING *`,
      [JSON.stringify(drafts)],
    );
    return rows;
  },

  async list(status, limit, offset) {
    const { rows } = await pool.query(
      `SELECT * FROM localization_drafts WHERE ($1::text IS NULL OR draft_status = $1)
       ORDER BY updated_at DESC, id DESC LIMIT $2 OFFSET $3`,
      [status, limit, offset],
    );
    return rows;
  },

  async candidates(limit) {
    const { rows } = await pool.query(
      `SELECT id, attempt_count, retry_generation FROM localization_drafts WHERE ${eligible}
       ORDER BY updated_at, id LIMIT $1`,
      [limit],
    );
    return rows;
  },

  async claim(candidate) {
    const { rows: [row] } = await pool.query(
      `UPDATE localization_drafts
       SET draft_status = 'processing', attempt_count = attempt_count + 1, updated_at = now()
       WHERE id = $1 AND attempt_count = $2 AND retry_generation = $3 AND ${eligible}
       RETURNING *`,
      [candidate.id, candidate.attempt_count, candidate.retry_generation],
    );
    return row;
  },

  async rescan(draft) {
    const { rowCount } = await pool.query(
      `UPDATE localization_drafts SET draft_status = 'rescanning', updated_at = now()
       WHERE id = $1 AND attempt_count = $2 AND retry_generation = $3 AND draft_status = 'processing'`,
      [draft.id, draft.attempt_count, draft.retry_generation],
    );
    return rowCount === 1;
  },

  async approve(id) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const { rows: [draft] } = await client.query(
        "SELECT * FROM localization_drafts WHERE id=$1 AND draft_status='review' AND NOT has_remaining_chinese FOR UPDATE", [id]);
      if (!draft) throw new HttpError(409, 'Bản nháp chưa sẵn sàng hoặc đã duyệt.');
      const productId = await store.publishLocalizedProduct(draft, client);
      await client.query("UPDATE localization_drafts SET product_id=$2, draft_status='published', updated_at=now() WHERE id=$1", [id, productId]);
      await client.query('COMMIT');
      return { product_id: productId, draft_status: 'published' };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  },
  async finish(draft, result) {
    const client = await pool.connect();
    let releaseError;
    try {
      await client.query('BEGIN');
      const { rows: [current] } = await client.query(
        `SELECT * FROM localization_drafts
         WHERE id = $1 AND attempt_count = $2 AND retry_generation = $3 AND draft_status IN ('processing', 'rescanning')
         FOR UPDATE`,
        [draft.id, draft.attempt_count, draft.retry_generation],
      );
      let row;
      if (current) {
        const updated = { ...current, ...result };
        ({ rows: [row] } = await client.query(
          `UPDATE localization_drafts SET
             product_id = $2, draft_status = $3, title_vi = $4, description_vi = $5, skus_vi_json = $6,
             image_cn_warnings_json = $7, remaining_fields_json = $8, has_remaining_chinese = $9,
             last_error = $10, updated_at = now()
           WHERE id = $1 RETURNING *`,
          [
            updated.id, updated.product_id, updated.draft_status, updated.title_vi, updated.description_vi,
            updated.skus_vi_json === null ? null : JSON.stringify(updated.skus_vi_json),
            JSON.stringify(updated.image_cn_warnings_json), JSON.stringify(updated.remaining_fields_json),
            updated.has_remaining_chinese, updated.last_error,
          ],
        ));
      }
      await client.query('COMMIT');
      return row;
    } catch (error) {
      try {
        await client.query('ROLLBACK');
      } catch (rollbackError) {
        releaseError = rollbackError;
      }
      throw error;
    } finally {
      client.release(releaseError);
    }
  },
};

const records = new Map();

function isActive(draft) {
  return draft.draft_status === 'review' || waitingStatuses.has(draft.draft_status) || runningStatuses.has(draft.draft_status);
}

function isEligible(draft) {
  return waitingStatuses.has(draft.draft_status) ||
    (runningStatuses.has(draft.draft_status) && Date.now() - Date.parse(draft.updated_at) >= leaseMs);
}

function oldestFirst(a, b) {
  return a.updated_at.localeCompare(b.updated_at) || a.id.localeCompare(b.id);
}

function sameAttempt(current, requested) {
  return current.attempt_count === requested.attempt_count && current.retry_generation === requested.retry_generation;
}

const memoryDrafts = {
  resetFailed(id) {
    const current = records.get(id);
    if (current?.draft_status !== 'failed') return undefined;
    if ([...records.values()].some((row) => row.source_url === current.source_url && isActive(row))) {
      throw new HttpError(409, 'URL nguồn đã có bản nháp đang chạy.');
    }
    const updated = {
      ...current, draft_status: 'pending_draft', attempt_count: 0,
      retry_generation: current.retry_generation + 1, last_error: null, updated_at: new Date().toISOString(),
    };
    records.set(id, updated);
    return updated;
  },
  enqueue(drafts) {
    const activeUrls = new Set([...records.values()].filter(isActive).map((draft) => draft.source_url));
    const rows = [];
    for (const draft of drafts) {
      if (activeUrls.has(draft.source_url)) continue;
      const now = new Date().toISOString();
      const row = {
        ...draft,
        id: randomUUID(),
        draft_status: 'pending_draft',
        attempt_count: 0,
        retry_generation: 0,
        max_attempts: 2,
        title_vi: null,
        description_vi: null,
        skus_vi_json: null,
        last_error: null,
        updated_at: now,
        created_at: now,
      };
      records.set(row.id, row);
      activeUrls.add(row.source_url);
      rows.push(row);
    }
    return rows;
  },

  list(status, limit, offset) {
    return [...records.values()].filter((draft) => !status || draft.draft_status === status)
      .sort((a, b) => oldestFirst(b, a)).slice(offset, offset + limit);
  },

  candidates(limit) {
    return [...records.values()].filter(isEligible).sort(oldestFirst).slice(0, limit);
  },

  claim(candidate) {
    const current = records.get(candidate.id);
    if (!sameAttempt(current, candidate) || !isEligible(current)) return undefined;
    const row = {
      ...current,
      draft_status: 'processing',
      attempt_count: current.attempt_count + 1,
      updated_at: new Date().toISOString(),
    };
    records.set(row.id, row);
    return row;
  },

  rescan(draft) {
    const current = records.get(draft.id);
    if (!sameAttempt(current, draft) || current.draft_status !== 'processing') return false;
    records.set(draft.id, { ...current, draft_status: 'rescanning', updated_at: new Date().toISOString() });
    return true;
  },

  approve(id) {
    const draft = records.get(id);
    if (draft?.draft_status !== 'review' || draft.has_remaining_chinese) {
      throw new HttpError(409, 'Bản nháp chưa sẵn sàng hoặc đã duyệt.');
    }
    const result = { product_id: store.publishLocalizedProduct(draft), draft_status: 'published' };
    records.set(id, { ...draft, ...result, updated_at: new Date().toISOString() });
    return result;
  },
  finish(draft, result) {
    const current = records.get(draft.id);
    if (!sameAttempt(current, draft) || !runningStatuses.has(current.draft_status)) {
      return undefined;
    }
    const row = { ...current, ...result, updated_at: new Date().toISOString() };

    records.set(row.id, row);
    return row;
  },
};

export const draftStore = pool ? postgresDrafts : memoryDrafts;
