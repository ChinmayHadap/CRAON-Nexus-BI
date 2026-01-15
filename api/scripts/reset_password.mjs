import bcrypt from 'bcryptjs';
import { query } from '../db/mssql_client.mjs';

async function resetPassword() {
    try {
        const email = 'admin@craon.com';
        const newPassword = 'password123';

        console.log(`Resetting password for ${email} to '${newPassword}'...`);

        const hash = await bcrypt.hash(newPassword, 10);

        // Update query
        await query('UPDATE users SET password_hash = @p1 WHERE email = @p2', [hash, email]);

        console.log('✅ Password reset successful.');
        process.exit(0);
    } catch (err) {
        console.error('❌ Reset failed:', err);
        process.exit(1);
    }
}

resetPassword();
