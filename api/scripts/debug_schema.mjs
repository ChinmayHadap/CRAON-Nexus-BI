import { query, getPool } from '../db/mssql_client.mjs';

async function debug() {
    try {
        const pool = await getPool();
        console.log('Connected to:', pool.config.database);

        console.log('--- Table Schema: users ---');
        // sp_help might return multiple result sets, query it directly or use INFORMATION_SCHEMA
        const schema = await query(`
            SELECT COLUMN_NAME, DATA_TYPE, CHARACTER_MAXIMUM_LENGTH 
            FROM INFORMATION_SCHEMA.COLUMNS 
            WHERE TABLE_NAME = 'users'
        `);
        console.table(schema.rows);

        console.log('--- Sample User ---');
        const user = await query('SELECT TOP 1 * FROM users');
        console.log(user.rows);

        process.exit(0);
    } catch (err) {
        console.error('Debug failed:', err);
        process.exit(1);
    }
}

debug();
