const sql = require('mssql');
const bcrypt = require('bcryptjs');

const config = {
    user: process.env.DB_USER || 'SA',
    password: process.env.DB_PASSWORD || 'sql@2019',
    server: process.env.DB_HOST || '192.168.0.4',
    database: process.env.DB_NAME || 'CRAON_Nexus_BI',
    options: {
        encrypt: false,
        trustServerCertificate: true,
        enableArithAbort: true
    }
};

async function fixAndReset() {
    try {
        await sql.connect(config);
        console.log('✅ Connected to Database');

        // 1. Fix Schema - Add missing columns if they don't exist
        try {
            await sql.query(`
                IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('users') AND name = 'failed_login_attempts')
                BEGIN
                    ALTER TABLE users ADD failed_login_attempts INT DEFAULT 0;
                    PRINT 'Added failed_login_attempts column';
                END
            `);
            await sql.query(`
                IF NOT EXISTS (SELECT * FROM sys.columns WHERE object_id = OBJECT_ID('users') AND name = 'locked_until')
                BEGIN
                    ALTER TABLE users ADD locked_until DATETIME2 NULL;
                    PRINT 'Added locked_until column';
                END
            `);
            console.log('✅ Schema Fix Applied');
        } catch (err) {
            console.error('❌ Schema Fix Failed:', err.message);
        }

        // 2. Reset Password
        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash('admin123', salt);
        const targetEmail = 'admin@craon.com';

        const result = await sql.query(`UPDATE users SET password_hash = '${hashedPassword}' WHERE email = '${targetEmail}'`);

        if (result.rowsAffected[0] > 0) {
            console.log(`✅ Password for ${targetEmail} reset to 'admin123'`);
        } else {
            console.log(`⚠️ User ${targetEmail} not found. Creating it...`);
            await sql.query(`
                INSERT INTO users (email, password_hash, role, is_active, created_at)
                VALUES ('${targetEmail}', '${hashedPassword}', 'Admin', 1, GETDATE())
            `);
            console.log(`✅ Created user ${targetEmail} with password 'admin123'`);
        }

        await sql.close();
    } catch (err) {
        console.error('❌ Operation Failed:', err);
    }
}

fixAndReset();
