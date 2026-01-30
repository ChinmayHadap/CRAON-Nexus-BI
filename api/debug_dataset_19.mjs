
import { getPool } from './db/mssql_client.mjs';

async function checkDataset() {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT * FROM datasets WHERE id = 19');
        console.log("Dataset Data:", JSON.stringify(result.recordset[0], null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkDataset();
