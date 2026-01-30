/**
 * api/routes/multisource_examples.mjs
 * Example Express routes wired with attachSource to demonstrate multi-source.
 */
import express from 'express';
import { attachSource } from '../middleware/source_resolver.mjs';
import { runQuery } from '../lib/run_query.mjs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sql = require('mssql');

export const router = express.Router();

// List enabled data sources (minimal fields for UI)
router.get('/datasources', async (req, res) => {
  try {
    const pool = new sql.ConnectionPool({
      server: process.env.META_DB_SERVER || 'localhost',
      database: process.env.META_DB_NAME || 'CRAON_NEXUS_DEMO',
      user: process.env.META_DB_USER || 'nexus_user',
      password: process.env.META_DB_PASSWORD || 'nexus_pass',
      options: {
        encrypt: (process.env.META_DB_ENCRYPT || 'true') === 'true',
        trustServerCertificate: (process.env.META_DB_TRUST || 'true') === 'true'
      },
      port: process.env.META_DB_PORT ? parseInt(process.env.META_DB_PORT, 10) : 1433
    });
    await pool.connect();
    const rs = await pool.request().query("SELECT SourceId, DisplayName, Engine, IsEnabled FROM nexus.DataSources WHERE IsEnabled = 1 ORDER BY DisplayName");
    await pool.close();
    res.json(rs.recordset);
  } catch (e) {
    res.status(500).json({ error: 'LIST_SOURCES_FAILED', detail: e.message });
  }
});

// Simple ad-hoc SQL runner (SELECT-only) using source from header/query
router.post('/reports/run-sql', attachSource, async (req, res) => {
  try {
    const { sqlText, params } = req.body || {};
    if (!sqlText) return res.status(400).json({ error: 'SQL_TEXT_REQUIRED' });
    const rows = await runQuery(req.dbpool, req.source.Engine, sqlText, params || {}, req.schema);
    res.json({ mode: 'Live', sourceId: req.source.SourceId, rows });
  } catch (e) {
    res.status(400).json({ error: 'RUN_SQL_FAILED', detail: e.message });
  }
});

// Example: list stored procedures from the chosen source (MSSQL only here)
router.get('/datasets/sp/available', attachSource, async (req, res) => {
  try {
    if (req.source.Engine !== 'mssql') return res.json([]);
    const q = `SELECT SPECIFIC_SCHEMA as [Schema], SPECIFIC_NAME as ProcName
               FROM INFORMATION_SCHEMA.ROUTINES
               WHERE ROUTINE_TYPE='PROCEDURE' AND SPECIFIC_SCHEMA = @schema
               ORDER BY SPECIFIC_NAME`;
    const r = await req.dbpool.query(q.replace('@schema', `'${(req.schema || 'rpt')}'`));
    res.json(r);
  } catch (e) {
    res.status(500).json({ error: 'LIST_SPS_FAILED', detail: e.message });
  }
});

export default router;
