
import { getPool } from './db/mssql_client.mjs';

async function updateParams() {
    try {
        const pool = await getPool();

        const paramsJson = JSON.stringify([
            {
                "name": "FromDate",
                "label": "From Date",
                "type": "date",
                "required": true,
                "default": "2024-04-01"
            },
            {
                "name": "ToDate",
                "label": "To Date",
                "type": "date",
                "required": true,
                "default": "2025-03-31"
            }
        ]);

        console.log('Updating Report 26 (Purchase Register)...');
        await pool.request()
            .input('params', paramsJson)
            .query('UPDATE reports SET params = @params WHERE id = 26');

        console.log('Updating Report 28 (Sales)...');
        await pool.request()
            .input('params', paramsJson)
            .query('UPDATE reports SET params = @params WHERE id = 28');

        console.log('✅ Reports updated successfully');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error updating reports:', err);
        process.exit(1);
    }
}

updateParams();
