import express from 'express';
import * as sql from 'mssql';
import { attachSource } from '../middleware/source_resolver.mjs';
import { runQuery } from '../lib/run_query.mjs';
export const router = express.Router();

function metaCfg() {
  return {
    server: process.env.META_DB_SERVER || 'localhost',
    database: process.env.META_DB_NAME || 'CRAON_NEXUS_DEMO',
    user: process.env.META_DB_USER || 'nexus_user',
    password: process.env.META_DB_PASSWORD || 'nexus_pass',
    options: { encrypt: (process.env.META_DB_ENCRYPT || 'true') === 'true',
               trustServerCertificate: (process.env.META_DB_TRUST || 'true') === 'true' },
    port: process.env.META_DB_PORT ? parseInt(process.env.META_DB_PORT,10) : 1433,
    pool: { max: 5, min: 0, idleTimeoutMillis: 30000 }
  };
}

async function withMeta(fn) {
  const pool = new sql.ConnectionPool(metaCfg());
  await pool.connect();
  try { return await fn(pool); }
  finally { try { await pool.close(); } catch(_){} }
}

router.get('/paramProviders', async (_req, res) => {
  try {
    const rows = await withMeta(async (pool) => {
      const rs = await pool.request().query(
        "SELECT ProviderId, DisplayName, Engine, Kind, ResultMapping, ParamSpec FROM nexus.ParamProviders WHERE IsEnabled=1 ORDER BY DisplayName"
      );
      return rs.recordset || [];
    });
    res.json(rows);
  } catch (e) {
    res.status(500).json({ error: 'LIST_FAILED', detail: e.message });
  }
});

router.post('/paramProviders/:id/run', attachSource, async (req, res) => {
  try {
    const providerId = req.params.id;
    const currentSourceId = (req.source && req.source.SourceId) || 'DEFAULT';
    const meta = await withMeta(async (pool) => {
      const r = await pool.request()
        .input('pid', sql.VarChar(50), providerId)
        .query("SELECT TOP 1 ProviderId, Engine, Kind, SqlText, ResultMapping, ParamSpec FROM nexus.ParamProviders WHERE ProviderId=@pid AND IsEnabled=1");
      return r.recordset?.[0] || null;
    });
    if (!meta) return res.status(404).json({ error: 'NOT_FOUND' });

    const ov = await withMeta(async (pool) => {
      const r = await pool.request()
        .input('pid', sql.VarChar(50), providerId)
        .input('sid', sql.VarChar(40), currentSourceId)
        .query("SELECT TOP 1 Engine, SqlText, ResultMapping FROM nexus.ParamProviderOverrides WHERE ProviderId=@pid AND SourceId=@sid");
      return r.recordset?.[0] || null;
    });

    const engine = ov?.Engine || meta.Engine;
    const sqlText = ov?.SqlText || meta.SqlText;
    const map = JSON.parse(ov?.ResultMapping || meta.ResultMapping || '{}');
    const spec = JSON.parse(meta.ParamSpec || '[]');
    const input = req.body?.params || {};
    const params = {};
    for (const k of spec) params[k] = (input[k] ?? null);

    const rows = await runQuery(req.dbpool, engine, sqlText, params, null);
    const list = Array.isArray(rows) ? rows.map(r => ({ value: r?.[map.value], label: r?.[map.label], _row: r })) : [];
    res.json(list);
  } catch (e) {
    res.status(500).json({ error: 'RUN_FAILED', detail: e.message });
  }
});

export default router;
