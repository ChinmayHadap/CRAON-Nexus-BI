
import { getPool } from './db/mssql_client.mjs';

async function checkReport() {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT id, name, dataset_id, dataset_type, dataset_slug, query FROM reports WHERE id = 26');
        console.log("Report 26:", JSON.stringify(result.recordset[0], null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkReport();
