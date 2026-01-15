import sql from 'mssql';

// Configuration
const config = {
    user: process.env.DB_USER || 'SA',
    password: process.env.DB_PASSWORD || 'sql@2019',
    server: process.env.DB_HOST || '192.168.0.4',
    database: process.env.DB_NAME || 'CRAON_Nexus_BI',
    options: {
        encrypt: false, // For local dev/network usually false unless certs set up
        trustServerCertificate: true, // Self-signed certs
        enableArithAbort: true
    }
};

// Global pool
let pool = null;

export const getPool = async () => {
    if (pool) return pool;
    try {
        pool = await new sql.ConnectionPool(config).connect();
        pool.on('error', err => {
            console.error('SQL Pool Error:', err);
            pool = null; // Reset on error to retry next time
        });
        return pool;
    } catch (err) {
        console.error('SQL Connection Error:', err);
        throw err;
    }
};

// Unified query function to mimic the pg client interface somewhat
// But maintaining MSSQL behavior. Returns { recordset: [], rowsAffected: [] }
// We accept text with @p1, @p2 etc placeholders and a params ARRAY [val1, val2]
// We will map indices to inputs.
export const query = async (text, params = []) => {
    const pool = await getPool();
    const request = pool.request();

    // Mapping $1, $2 (Postgres style) to @p0, @p1 (MSSQL style) is tricky if we use existing code.
    // Better to update the calling code to use standard MSSQL inputs or
    // write a parser here. 
    // Given I am rewriting the routes, I will assume the routes will pass 
    // (text, params) where text uses @p0, @p1... OR I handle standard parameterized inputs.

    // Simplest approach: Use `input('p'+index, val)` and expect query to use `@p0`, `@p1`.
    // NOTE: Postgres is 1-based ($1), I will use 0-based or 1-based? 
    // Let's stick to 1-based for consistency with the code I just wrote if I can regex replace easily.
    // Rewriting routes to use strict MSSQL syntax is safer.

    // So here, simply bind params.
    params.forEach((val, idx) => {
        request.input(`p${idx + 1}`, val); // @p1, @p2...
    });

    const result = await request.query(text);
    // Standardize return to match PG slightly for easier consumption: { rows: result.recordset }
    return {
        rows: result.recordset || [],
        original: result
    };
};

export default {
    query,
    getPool,
    sql // Export sql for types if needed
};
