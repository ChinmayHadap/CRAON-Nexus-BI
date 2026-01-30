/**
 * api/lib/run_query.mjs
 * Engine-agnostic runner that uses a pool with a .query(sql, params) API.
 * Validates SELECT-only and optional schema prefix.
 */
const FORBIDDEN = /\b(INSERT|UPDATE|DELETE|MERGE|EXEC|DROP|ALTER|CREATE|TRUNCATE|GRANT|REVOKE)\b/i;

export function validateSelectOnly(sqlText){
  const s = (sqlText || '').trim();
  if (!/^SELECT\b/i.test(s)) throw new Error('ONLY_SELECT_ALLOWED');
  if (FORBIDDEN.test(s)) throw new Error('DANGEROUS_TOKENS_DETECTED');
}

export function enforceSchema(sqlText, schemaPrefix){
  if(!schemaPrefix) return;
  const rx = /\bFROM\s+([\w\.]+)/ig;
  let m;
  while((m = rx.exec(sqlText))){
    const ref = (m[1]||'').toLowerCase();
    if (!ref.startsWith(schemaPrefix.toLowerCase()+'.'))
      throw new Error(`SCHEMA_RESTRICTED: only '${schemaPrefix}.*' tables allowed`);
  }
}

export async function runQuery(dbpool, engine, sqlText, params, schemaPrefix){
  validateSelectOnly(sqlText);
  if (schemaPrefix) enforceSchema(sqlText, schemaPrefix);
  const rows = await dbpool.query(sqlText, params);
  return Array.isArray(rows) ? rows : (rows?.recordset || []);
}
