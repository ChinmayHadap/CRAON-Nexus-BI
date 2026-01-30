
import { getPool } from './db/mssql_client.mjs';

async function listColumns() {
    try {
        const pool = await getPool();
        const result = await pool.request().query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'reports'");
        console.log("Columns:", JSON.stringify(result.recordset.map(r => r.COLUMN_NAME), null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

listColumns();
