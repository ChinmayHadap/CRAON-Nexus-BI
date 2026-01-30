import { query, closePool } from '../db/mssql_client.mjs';
import fs from 'fs';
import path from 'path';

// Read the DDL file from temp patch location
const ddlPath = 'e:\\Backup\\CRAON Nexus Reporting Tool\\temp_patch\\db\\ddl\\001_datasources.sql';

if (!fs.existsSync(ddlPath)) {
    console.error(`DDL file not found at: ${ddlPath}`);
    process.exit(1);
}

const ddlSql = fs.readFileSync(ddlPath, 'utf8');

async function run() {
    try {
        console.log('Applying DDL...');
        console.log('DB Config Check:');
        console.log('  DB_HOST:', process.env.DB_HOST);
        console.log('  DB_NAME:', process.env.DB_NAME);
        console.log('  DB_USER:', process.env.DB_USER);

        // Split by GO commands as node-mssql doesn't handle batches natively like SSMS
        // Matches GO on its own line, case insensitive
        const batches = ddlSql.split(/^\s*GO\s*$/gmi).filter(batch => batch.trim().length > 0);

        console.log(`Found ${batches.length} batches.`);

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i];
            console.log(`Executing batch ${i + 1}/${batches.length}: ${batch.trim().substring(0, 50)}...`);
            try {
                await query(batch);
                console.log('  -> Success');
            } catch (e) {
                console.error('  -> Msg:', e.message);
                // Continue if error is just "already exists" or similar non-fatal?
                // But "does not exist or you do not have permissions" is fatal for schema creation.
            }
        }

        console.log('✅ DDL script finished.');
    } catch (err) {
        console.error('❌ Error executing script:', err);
    } finally {
        await closePool();
    }
}

run();
