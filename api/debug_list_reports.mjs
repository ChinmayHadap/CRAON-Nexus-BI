
import { getPool } from './db/mssql_client.mjs';

async function listReports() {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT id, name, params FROM reports');
        console.log("Reports:", JSON.stringify(result.recordset, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

listReports();
