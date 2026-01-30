
import { getPool } from './db/mssql_client.mjs';

async function checkDatasetByName() {
    try {
        const pool = await getPool();
        const result = await pool.request().input('name', 'Purchase Register').query("SELECT * FROM datasets WHERE name = @name OR title = @name");
        console.log("Dataset Data:", JSON.stringify(result.recordset[0], null, 2));
        process.exit(0);
    } catch (err) {
        console.error(err);
        process.exit(1);
    }
}

checkDatasetByName();
