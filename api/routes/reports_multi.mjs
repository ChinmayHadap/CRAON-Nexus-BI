import express from 'express';
import { runQuery } from '../lib/run_query.mjs';
import { getDataSourceById, getPoolFor } from '../db/connection_registry.mjs';
export const router = express.Router();

router.post('/reports/run-sql-multi', async (req, res) => {
  try {
    const { sqlText, params, sourceIds } = req.body || {};
    if (!sqlText) return res.status(400).json({ error: 'SQL_TEXT_REQUIRED' });
    const ids = Array.isArray(sourceIds) && sourceIds.length ? sourceIds : [];
    if (!ids.length) return res.status(400).json({ error: 'SOURCE_IDS_REQUIRED' });
    const all = [];
    for (const sid of ids) {
      const source = await getDataSourceById(sid);
      const pool = await getPoolFor(source);
      const rows = await runQuery(pool, source.Engine, sqlText, params || {}, source.SchemaPrefix || null);
      for (const r of rows) all.push({ SourceId: sid, ...r });
    }
    res.json({ mode: 'LiveMulti', rows: all });
  } catch (e) {
    res.status(400).json({ error: 'RUN_SQL_MULTI_FAILED', detail: e.message });
  }
});

export default router;
