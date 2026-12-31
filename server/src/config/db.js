import pg from 'pg';
import { env } from './env.js';

const { Pool, types } = pg;
// Parse PostgreSQL NUMERIC / DECIMAL (OID 1700) as JavaScript numbers
types.setTypeParser(1700, (val) => (val === null ? null : parseFloat(val)));

export const pool = new Pool({
  connectionString: env.databaseUrl || undefined,
  host: env.pgHost,
  port: env.pgPort,
  user: env.pgUser,
  password: env.pgPassword,
  database: env.pgDatabase,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 3000,
});

export let dbStatus = {
  mode: 'connecting', // 'postgresql' | 'demo-file' | 'offline'
  connected: false,
  message: 'Initializing database connection...',
};

export async function testPostgresConnection() {
  try {
    const res = await pool.query('SELECT NOW() AS now');
    dbStatus = {
      mode: 'postgresql',
      connected: true,
      message: `Connected to PostgreSQL (${env.pgDatabase})`,
      serverTime: res.rows[0].now,
    };
    return true;
  } catch (err) {
    if (env.demoDbFallback) {
      dbStatus = {
        mode: 'demo-file',
        connected: true,
        message: `PostgreSQL unavailable (${err.code || err.message}). Running in clearly-labelled Local Demo Storage mode persisted to server/data/yaatri-demo.json.`,
      };
    } else {
      dbStatus = {
        mode: 'offline',
        connected: false,
        message: `PostgreSQL unavailable: ${err.message}`,
      };
    }
    return false;
  }
}

export function isPostgresActive() {
  return dbStatus.mode === 'postgresql';
}

export async function query(text, params = []) {
  return pool.query(text, params);
}
