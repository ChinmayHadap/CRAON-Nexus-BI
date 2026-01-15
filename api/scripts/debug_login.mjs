import { query, getPool } from '../db/mssql_client.mjs';

async function testLogin() {
    try {
        console.log('Testing Login Query...');
        const email = 'admin@craon.com';

        // Test 1: Simple Select
        console.log(`Running: SELECT * FROM users WHERE email = '${email}'`);
        const res1 = await query(`SELECT * FROM users WHERE email = '${email}'`);
        console.log('Result 1:', res1.rows.length, 'rows');

        // Test 2: Parameterized
        console.log(`Running: SELECT * FROM users WHERE email = @p1 with param [${email}]`);
        const res2 = await query('SELECT * FROM users WHERE email = @p1', [email]);
        console.log('Result 2:', res2.rows.length, 'rows');

        if (res2.rows.length > 0) {
            const user = res2.rows[0];
            console.log('User found:', user);

            // Test 3: Update
            console.log(`Running: UPDATE users SET last_login = GETDATE() WHERE id = @p1 with param [${user.id}]`);
            await query('UPDATE users SET last_login = GETDATE() WHERE id = @p1', [user.id]);
            console.log('Update successful.');
        }

        // Check triggers
        console.log('--- Triggers on users ---');
        const triggers = await query("SELECT name FROM sys.triggers WHERE parent_id = OBJECT_ID('users')");
        console.table(triggers.rows);

        process.exit(0);
    } catch (err) {
        console.error('❌ Test Failed:', err);
        process.exit(1);
    }
}

testLogin();
