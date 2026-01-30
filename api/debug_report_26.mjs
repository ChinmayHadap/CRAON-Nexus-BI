
import { getPool } from './db/mssql_client.mjs';

async function checkReport() {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT * FROM reports WHERE id = 26');
        console.log("Columns:", Object.keys(result.recordset[0] || {}));
        console.log("Report Data:", JSON.stringify(result.recordset[0], null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkReport();
