/**
 * api/db/connection_registry.mjs
 * Connection registry for multi-source (MSSQL / HANA). Caches pools per source.
 */
import LRU from 'lru-cache';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sql = require('mssql');
import { createHanaPool } from './hana_client.mjs';

const cache = new LRU({ max: 50, ttl: 15 * 60 * 1000 }); // 15 minutes

// --- Metadata access (reads from CRAON Nexus metadata DB via env) ---
const META = {
  server: process.env.META_DB_SERVER || 'localhost',
  database: process.env.META_DB_NAME || 'CRAON_NEXUS_DEMO',
  user: process.env.META_DB_USER || 'nexus_user',
  password: process.env.META_DB_PASSWORD || 'nexus_pass',
  options: {
    encrypt: (process.env.META_DB_ENCRYPT || 'true') === 'true',
    trustServerCertificate: (process.env.META_DB_TRUST || 'true') === 'true'
  },
  port: process.env.META_DB_PORT ? parseInt(process.env.META_DB_PORT, 10) : 1433
};

let metaPoolPromise = null;
async function getMetaPool() {
  if (!metaPoolPromise) {
    const cfg = {
      server: META.server,
      database: META.database,
      user: META.user,
      password: META.password,
      options: META.options,
      port: META.port,
      pool: { max: 5, min: 0, idleTimeoutMillis: 30000 }
    };
    const pool = new sql.ConnectionPool(cfg);
    metaPoolPromise = pool.connect().then(p => p).catch(e => { metaPoolPromise = null; throw e; });
  }
  return metaPoolPromise;
}

export async function getDataSourceById(sourceId) {
  const pool = await getMetaPool();
  const q = `SELECT TOP 1 * FROM nexus.DataSources WHERE SourceId = @sid AND IsEnabled = 1`;
  const req = pool.request();
  req.input('sid', sql.VarChar(40), sourceId);
  const rs = await req.query(q);
  if (!rs.recordset.length) throw new Error('DATASOURCE_DISABLED_OR_MISSING');
  return rs.recordset[0];
}

async function createMssqlPool(source, password) {
  const cfg = {
    server: source.Host,
    database: source.DatabaseName,
    user: source.UserName,
    password: password,
    port: source.Port || 1433,
    options: Object.assign({ encrypt: true, trustServerCertificate: false }, JSON.parse(source.OptionsJson || '{}')),
    pool: { max: 10, min: 0, idleTimeoutMillis: 30000 }
  };
  const pool = new sql.ConnectionPool(cfg);
  await pool.connect();
  // Uniform query interface
  return {
    engine: 'mssql',
    async query(sqlText, params = {}) {
      const r = pool.request();
      if (params && typeof params === 'object' && !Array.isArray(params)) {
        Object.entries(params).forEach(([k, v]) => r.input(k, v));
      }
      const out = await r.query(sqlText);
      return out.recordset || [];
    },
    async close() { try { await pool.close(); } catch (e) { } }
  };
}

export async function getPoolFor(source) {
  const key = `${source.Engine}:${source.Host}:${source.Port}:${source.DatabaseName}:${source.UserName}`;
  if (cache.has(key)) return cache.get(key);
  const passEnvKey = source.SecretRef;
  const password = process.env[passEnvKey];
  if (!password) {
    throw new Error(`SECRET_MISSING: Set environment variable '${passEnvKey}' for DataSource '${source.SourceId}'.`);
  }
  let pool;
  if (source.Engine === 'mssql') {
    pool = await createMssqlPool(source, password);
  } else if (source.Engine === 'hana') {
    pool = await createHanaPool({
      host: source.Host, port: source.Port || 30015,
      dbname: source.DatabaseName, uid: source.UserName, pwd: password,
      options: JSON.parse(source.OptionsJson || '{}')
    });
  } else {
    throw new Error('ENGINE_NOT_SUPPORTED');
  }
  cache.set(key, pool);
  return pool;
}
