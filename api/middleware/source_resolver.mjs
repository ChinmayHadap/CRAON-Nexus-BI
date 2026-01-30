/**
 * api/middleware/source_resolver.mjs
 * Resolves the target DataSource and attaches {source, dbpool, schema} to req.
 */
import { getDataSourceById, getPoolFor } from '../db/connection_registry.mjs';

export async function attachSource(req, res, next) {
  try {
    const sourceId =
      (req.dataset && req.dataset.SourceId) ||
      req.headers['x-source-id'] ||
      req.query.sourceId ||
      (req.user && req.user.defaultSourceId) ||
      'DEFAULT';

    const source = await getDataSourceById(sourceId);
    const dbpool = await getPoolFor(source);

    req.source = source;
    req.dbpool = dbpool;
    req.schema = source.SchemaPrefix || 'rpt';
    return next();
  } catch (e) {
    return res.status(500).json({ error: 'SOURCE_RESOLVE_FAILED', detail: e.message });
  }
}
