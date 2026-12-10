import pg from 'pg';

import { config } from './env.js';

export const pool = config.databaseUrl
  ? new pg.Pool({
      connectionString: config.databaseUrl,
      connectionTimeoutMillis: 3000,
      statement_timeout: 5000,
    })
  : null;

pool?.on('error', (error) => {
  console.error('Kết nối PostgreSQL đang rảnh gặp lỗi.', error.code);
});
