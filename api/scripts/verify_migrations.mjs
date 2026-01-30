import 'dotenv/config';
import sql from 'mssql';
import { fileURLToPath } from 'url';

// Debug: Check env vars immediately
console.log('Environment Debug:');
console.log('  CWD:', process.cwd());
console.log('  DB_HOST:', process.env.DB_HOST ? `"${process.env.DB_HOST}"` : 'UNDEFINED');
console.log('  DB_NAME:', process.env.DB_NAME ? `"${process.env.DB_NAME}"` : 'UNDEFINED');
console.log('  DB_USER:', process.env.DB_USER ? `"${process.env.DB_USER}"` : 'UNDEFINED');
// Don't log password

if (!process.env.DB_HOST) {
    console.error('CRITICAL: DB_HOST is missing from environment!');
}

const config = {
    server: process.env.DB_HOST,
    database: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    options: {
        encrypt: true,
        trustServerCertificate: true
    }
};

async function verifyTables() {
    console.log('\n🔍 Verifying database tables...');

    try {
        const pool = await sql.connect(config);
        console.log('✅ Connected to database');

        // Check for columns in reports table
        const columnsResult = await pool.request().query(`
            SELECT c.name
            FROM sys.columns c
            JOIN sys.tables t ON c.object_id = t.object_id
            WHERE t.name = 'reports'
            ORDER BY c.name
        `);

        console.log('\n📊 Columns in dbo.reports:');
        columnsResult.recordset.forEach(r => console.log(`  🔹 ${r.name}`));

        // Exit after listing
        await pool.close();
        process.exit(0);
    } catch (error) {
        console.error('❌ Verification failed:', error.message);
        console.error('Stack:', error.stack);
        process.exit(1);
    }
}

verifyTables();
