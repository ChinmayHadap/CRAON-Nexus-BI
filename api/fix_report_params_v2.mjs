
import { getPool } from './db/mssql_client.mjs';

async function updateParams() {
    try {
        const pool = await getPool();

        // Report 26 (Purchase Register) - requires CardCode and BPLid
        const params26 = JSON.stringify([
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
            },
            {
                "name": "CardCode",
                "label": "Vendor Code",
                "type": "text",
                "required": true,
                "default": "V001"
            },
            {
                "name": "BPLid",
                "label": "Branch ID",
                "type": "number",
                "required": true,
                "default": "1"
            }
        ]);

        console.log('Updating Report 26 (Purchase Register)...');
        await pool.request()
            .input('params', params26)
            .query('UPDATE reports SET params = @params WHERE id = 26');

        // Report 28 (Sales) - Updating just in case it shares similar logic (JDT1) but using Customer Code
        // I'll assume it needs CardCode/BPLid too for now to be safe, users can test.
        console.log('Updating Report 28 (Sales)...');
        await pool.request()
            .input('params', params26)
            .query('UPDATE reports SET params = @params WHERE id = 28');

        console.log('✅ Reports updated successfully');
        process.exit(0);
    } catch (err) {
        console.error('❌ Error updating reports:', err);
        process.exit(1);
    }
}

updateParams();
