import { getPool } from './db/mssql_client.mjs';
import fs from 'fs';
import path from 'path';

async function runMigration() {
    try {
        const sqlPath = process.argv[2];
        if (!sqlPath) {
            console.error('Usage: node run_migration.mjs <path_to_sql_file>');
            process.exit(1);
        }

        console.log(`Reading migration file: ${sqlPath}`);
        const sqlContent = fs.readFileSync(sqlPath, 'utf8');

        console.log('Connecting to database...');
        const pool = await getPool();

        console.log('Executing migration...');
        // Use batch to allow multiple statements if needed
        await pool.request().batch(sqlContent);

        console.log('✅ Migration executed successfully.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Migration failed:', err);
        process.exit(1);
    }
}

runMigration();
