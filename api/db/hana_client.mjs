/**
 * api/db/hana_client.mjs
 * Minimal HANA wrapper using @sap/hana-client.
 * For production, consider a proper pool wrapper.
 */
import hana from '@sap/hana-client';

export async function createHanaPool(cfg) {
  const connStr =
    `SERVERNODE=${cfg.host}:${cfg.port};` +
    (cfg.dbname ? `DATABASE=${cfg.dbname};` : '') +
    `UID=${cfg.uid};PWD=${cfg.pwd};`;

  return {
    engine: 'hana',
    async query(sqlText, params = {}) {
      return new Promise((resolve, reject) => {
        const conn = hana.createConnection();
        conn.connect(connStr, (err) => {
          if (err) return reject(err);
          const stmt = conn.prepare(sqlText);
          const paramArray = Array.isArray(params)
            ? params
            : Object.values(params || {});
          stmt.exec(paramArray, (e2, rows) => {
            try { stmt.drop(); } catch(_) {}
            try { conn.disconnect(); } catch(_) {}
            if (e2) return reject(e2);
            resolve(rows || []);
          });
        });
      });
    },
    async close(){ /* no-op */ }
  };
}
