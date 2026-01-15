import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query } from '../db/mssql_client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const INIT_SQL_FILE = path.join(__dirname, '../db/init_mssql.sql');

async function initDB() {
    console.log('🚀 Initializing Database Schema...');
    try {
        const sql = fs.readFileSync(INIT_SQL_FILE, 'utf8');
        // Remove comments if they might cause issues, or just run. 
        // MSSQL driver might not like 'GO' if present (it's a tool features), but my file has them commented.
        // It might fail on multiple statements if not enabled? 'mssql' usually handles it.

        await query(sql);
        console.log('✅ Database Schema Initialized.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Initialization Failed:', err);
        process.exit(1);
    }
}

initDB();
