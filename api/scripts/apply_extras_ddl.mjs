import { query, closePool } from '../db/mssql_client.mjs';
import fs from 'fs';

const ddlPath = 'e:\\Backup\\CRAON Nexus Reporting Tool\\temp_extras_patch\\db\\ddl\\002_multi_source_extras.sql';

if (!fs.existsSync(ddlPath)) {
    console.error(`DDL file not found at: ${ddlPath}`);
    process.exit(1);
}

const ddlSql = fs.readFileSync(ddlPath, 'utf8');

async function run() {
    try {
        console.log('Applying Multi-Source Extras DDL...');

        const batches = ddlSql.split(/^\s*GO\s*$/gmi).filter(batch => batch.trim().length > 0);
        console.log(`Found ${batches.length} batches.`);

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i];
            console.log(`Executing batch ${i + 1}/${batches.length}...`);
            try {
                await query(batch);
                console.log('  -> Success');
            } catch (e) {
                console.error('  -> Error:', e.message);
            }
        }

        console.log('✅ Multi-Source Extras DDL applied successfully.');
    } catch (err) {
        console.error('❌ Error executing script:', err);
    } finally {
        await closePool();
    }
}

run();
