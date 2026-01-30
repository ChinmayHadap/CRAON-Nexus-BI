import { query } from './db/mssql_client.mjs';

async function listTables() {
    try {
        const res = await query("SELECT TABLE_SCHEMA + '.' + TABLE_NAME as FullName FROM INFORMATION_SCHEMA.TABLES");
        console.log(res.rows.map(r => r.FullName));
    } catch (e) {
        console.error(e);
    }
}

listTables();
