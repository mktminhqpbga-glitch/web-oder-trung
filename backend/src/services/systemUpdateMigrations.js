import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import pg from 'pg';

// Automatic migrations are deliberately additive so an older application can still run.
export function validateUpdateMigration(sql) {
  const text = sql.replace(/--[^\n]*|\/\*[\s\S]*?\*\//g, '').trim();
  const statements = text.split(';').map((statement) => statement.trim()).filter(Boolean);
  if (!statements.length || statements.some((statement) => {
    if (/^CREATE\s+TABLE\s+IF\s+NOT\s+EXISTS\s+[a-z_][a-z0-9_.]*\s*\([\s\S]*\)$/i.test(statement)) return false;
    if (/^CREATE\s+(?:UNIQUE\s+)?INDEX\s+IF\s+NOT\s+EXISTS\s+/i.test(statement)) return false;
    return !/^ALTER\s+TABLE\s+[a-z_][a-z0-9_.]*\s+ADD\s+COLUMN\s+IF\s+NOT\s+EXISTS\s+[a-z_][a-z0-9_]*\s+(?:text|boolean|integer|bigint|numeric(?:\(\d+(?:,\d+)?\))?|jsonb|timestamptz|uuid|date)(?:\s+DEFAULT\s+(?:NULL|true|false|[-+]?\d+(?:\.\d+)?|'[^']*'))?$/i.test(statement);
  }) || /\b(?:DROP|TRUNCATE|UPDATE|DELETE|INSERT|COPY|DO|EXECUTE|COMMIT|ROLLBACK|BEGIN)\b/i.test(text)) {
    throw new Error('Migration tự động chỉ hỗ trợ thêm bảng/index và cột nullable; không thay đổi/xóa dữ liệu cũ.');
  }
}

export async function applyUpdateMigrations(root, databaseUrl) {
  const folder = join(root, 'database/migrations');
  let names;
  try { names = (await readdir(folder)).filter((name) => /^\d{8}_\d{3}_[a-z0-9_]+\.sql$/.test(name)).sort(); }
  catch (error) { if (error.code === 'ENOENT') return []; throw error; }
  const files = [];
  for (const name of names) {
    const sql = await readFile(join(folder, name), 'utf8');
    validateUpdateMigration(sql);
    files.push({ name, sql, checksum: createHash('sha256').update(sql).digest('hex') });
  }
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('mooz:system-migrations',0))");
    await client.query(`CREATE TABLE IF NOT EXISTS system_update_migrations (
      id text PRIMARY KEY, checksum text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now()
    )`);
    const applied = [];
    for (const file of files) {
      const row = (await client.query('SELECT checksum FROM system_update_migrations WHERE id=$1', [file.name])).rows[0];
      if (row) {
        if (row.checksum !== file.checksum) throw new Error('Checksum migration đã chạy không khớp: ' + file.name);
        continue;
      }
      await client.query(file.sql);
      await client.query('INSERT INTO system_update_migrations (id, checksum) VALUES ($1,$2)', [file.name, file.checksum]);
      applied.push(file.name);
    }
    await client.query('COMMIT');
    return applied;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally { await client.end(); }
}

export function postgresBackupEnvironment(databaseUrl) {
  const url = new URL(databaseUrl);
  if (!['postgres:', 'postgresql:'].includes(url.protocol)) throw new Error('Cần PostgreSQL để sao lưu trước cập nhật.');
  return {
    PGHOST: url.hostname, PGPORT: url.port || '5432', PGDATABASE: decodeURIComponent(url.pathname.slice(1)),
    PGUSER: decodeURIComponent(url.username), PGPASSWORD: decodeURIComponent(url.password),
    ...(url.searchParams.has('sslmode') && { PGSSLMODE: url.searchParams.get('sslmode') }),
    ...(url.searchParams.has('sslrootcert') && { PGSSLROOTCERT: url.searchParams.get('sslrootcert') }),
    ...(url.searchParams.has('options') && { PGOPTIONS: url.searchParams.get('options') }),
  };
}
