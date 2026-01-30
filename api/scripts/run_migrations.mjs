import 'dotenv/config';
import sql from 'mssql';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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

async function runMigration(filename) {
    console.log(`\n📄 Running migration: ${filename}`);

    // Check if file exists
    const migrationPath = path.join(__dirname, '..', 'migrations', filename);
    if (!fs.existsSync(migrationPath)) {
        console.error(`❌ Migration file not found: ${migrationPath}`);
        return false;
    }

    const migrationSQL = fs.readFileSync(migrationPath, 'utf8');
    console.log(`  Read ${migrationSQL.length} bytes.`);

    let pool;
    try {
        pool = await sql.connect(config);

        // Split by GO statements (case insensitive, allowing whitespace around)
        // Regex handles \r\n or \n
        const batches = migrationSQL
            .split(/^[\t ]*GO[\t ]*$/im)
            .map(b => b.trim())
            .filter(b => b.length > 0);

        console.log(`  Found ${batches.length} batches to execute.`);

        for (let i = 0; i < batches.length; i++) {
            const batch = batches[i];
            console.log(`  Executing batch ${i + 1}/${batches.length}...`);
            try {
                await pool.request().query(batch);
            } catch (err) {
                console.error(`  ❌ Error in batch ${i + 1}:`);
                console.error(err.message);
                throw err;
            }
        }

        console.log(`✅ Migration completed: ${filename}`);
        return true;
    } catch (error) {
        console.error(`❌ Migration failed: ${filename}`);
        console.error(error.message);
        return false;
    } finally {
        if (pool) await pool.close();
    }
}

async function runAllMigrations() {
    console.log('🚀 Starting database migrations...\n');

    const migrations = [
        '002_notifications.sql',
        '003_favorites_recent.sql'
    ];

    let success = true;

    for (const migration of migrations) {
        const result = await runMigration(migration);
        if (!result) {
            success = false;
            break;
        }
    }

    if (success) {
        console.log('\n✅ All migrations completed successfully!');
    } else {
        console.log('\n❌ Migration failed. Please fix errors and try again.');
        process.exit(1);
    }
}

// Run directly
runAllMigrations()
    .then(() => process.exit(0))
    .catch(error => {
        console.error('Fatal error:', error);
        process.exit(1);
    });

export { runMigration, runAllMigrations };
