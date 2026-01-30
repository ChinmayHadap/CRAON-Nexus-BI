
import { getPool } from './db/mssql_client.mjs';

async function listDatasets() {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT TOP 10 id, name, title, type FROM datasets');
        console.log("Datasets:", JSON.stringify(result.recordset, null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

listDatasets();
