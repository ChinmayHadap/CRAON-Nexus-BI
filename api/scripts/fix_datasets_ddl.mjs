import { query, closePool } from '../db/mssql_client.mjs';

async function run() {
    try {
        console.log('Applying Fix for Datasets table...');

        // Fix: Use 'datasets' instead of 'nexus.Datasets'
        const sql = "IF COL_LENGTH('datasets','SourceId') IS NULL BEGIN ALTER TABLE datasets ADD SourceId VARCHAR(40) NOT NULL DEFAULT('DEFAULT'); PRINT 'Column Added'; END ELSE PRINT 'Column Exists'";

        await query(sql);
        console.log('✅ Fix applied successfully.');
    } catch (err) {
        console.error('❌ Error applying Fix:', err);
    } finally {
        await closePool();
    }
}

run();
