import { getPool } from './db/mssql_client.mjs';
import bcrypt from 'bcryptjs';

async function seedAdmin() {
    try {
        console.log('Connecting to database...');
        const pool = await getPool();

        const email = 'admin@localhost';
        const password = 'admin123';
        const role = 'Admin';
        const hash = await bcrypt.hash(password, 10);

        console.log(`Seeding admin user: ${email}`);

        // Check if exists
        const check = await pool.request()
            .input('email', email)
            .query('SELECT id FROM users WHERE email = @email');

        if (check.recordset.length > 0) {
            console.log('Admin user exists. Updating password...');
            await pool.request()
                .input('hash', hash)
                .input('email', email)
                .query('UPDATE users SET password_hash = @hash, is_active = 1, locked_until = NULL, failed_login_attempts = 0 WHERE email = @email');
        } else {
            console.log('Creating new admin user...');
            await pool.request()
                .input('email', email)
                .input('hash', hash)
                .input('role', role)
                .query('INSERT INTO users (email, password_hash, role, is_active) VALUES (@email, @hash, @role, 1)');
        }

        console.log('✅ Admin user seeded successfully.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Seeding failed:', err);
        process.exit(1);
    }
}

seedAdmin();
