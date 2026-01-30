import sql from 'mssql';
import dotenv from 'dotenv';
// Load env vars
dotenv.config();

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

async function verifyFinal() {
    console.log('🔍 Final Verification of Database Objects...\n');
    let pool;
    try {
        pool = await sql.connect(config);

        // 1. Check Tables
        const tables = ['notifications', 'notification_preferences', 'report_favorites', 'report_views'];
        console.log('📊 Tables:');
        for (const t of tables) {
            const res = await pool.request().query(`SELECT OBJECT_ID('${t}') as id`);
            if (res.recordset[0].id) console.log(`  ✅ ${t}`);
            else console.error(`  ❌ ${t} MISSING`);
        }

        // 2. Check Views
        const views = ['vw_popular_reports', 'vw_favorited_reports'];
        console.log('\n👁️  Views:');
        for (const v of views) {
            const res = await pool.request().query(`SELECT OBJECT_ID('${v}') as id`);
            if (res.recordset[0].id) console.log(`  ✅ ${v}`);
            else console.error(`  ❌ ${v} MISSING`);
        }

        // 3. Check Stored Procedures
        const procs = ['sp_cleanup_old_notifications', 'sp_record_report_view'];
        console.log('\n📝 Stored Procedures:');
        for (const p of procs) {
            const res = await pool.request().query(`SELECT OBJECT_ID('${p}') as id`);
            if (res.recordset[0].id) console.log(`  ✅ ${p}`);
            else console.error(`  ❌ ${p} MISSING`);
        }

        console.log('\n✨ Verification Finished');
    } catch (err) {
        console.error('❌ Verification Error:', err.message);
    } finally {
        if (pool) await pool.close();
        process.exit(0);
    }
}

verifyFinal();
