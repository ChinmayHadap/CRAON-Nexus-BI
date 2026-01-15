import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query } from '../db/postgres_client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Paths to existing JSON files
const DB_DIR = path.join(__dirname, '../../db');
const USERS_FILE = path.join(DB_DIR, 'users.json');
const FOLDERS_FILE = path.join(DB_DIR, 'folders.json');
const REPORTS_FILE = path.join(DB_DIR, 'saved_reports.json');

async function migrate() {
    console.log('🚀 Starting Data Migration (JSON -> PostgreSQL)...');

    try {
        // 1. Migrate Users
        if (fs.existsSync(USERS_FILE)) {
            const users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
            console.log(`Processing ${users.length} users...`);

            for (const u of users) {
                // Check if exists
                const res = await query('SELECT id FROM users WHERE email = $1', [u.email]);
                if (res.rowCount === 0) {
                    await query(
                        'INSERT INTO users (email, password_hash, role) VALUES ($1, $2, $3)',
                        [u.email, u.password_hash || 'placeholder', u.role]
                    );
                }
            }
            console.log('✅ Users migrated.');
        }

        // 2. Migrate Folders
        // Note: JSON folders might not have IDs or parent_ids in a relational way compatible with our new schema 
        // if they were just simple names. Assuming standard structure: { id, name, parentId }
        const folderIdMap = new Map(); // Old ID -> New ID

        if (fs.existsSync(FOLDERS_FILE)) {
            const data = JSON.parse(fs.readFileSync(FOLDERS_FILE, 'utf8'));
            const folders = data.folders || [];
            console.log(`Processing ${folders.length} folders...`);

            // Sort by parentId (null first) to ensure parents exist
            folders.sort((a, b) => (a.parentId || 0) - (b.parentId || 0));

            for (const f of folders) {
                let parentId = null;
                if (f.parentId) {
                    parentId = folderIdMap.get(f.parentId); // Get new DB ID
                }

                const res = await query(
                    'INSERT INTO folders (name, parent_id, color_tag) VALUES ($1, $2, $3) RETURNING id',
                    [f.name, parentId, f.color || '#6366F1']
                );

                // Map old ID to new DB ID
                folderIdMap.set(f.id, res.rows[0].id);
            }
            console.log('✅ Folders migrated.');
        }

        // 3. Migrate Reports
        if (fs.existsSync(REPORTS_FILE)) {
            const reports = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));
            console.log(`Processing ${reports.length} reports...`);

            // Get a default user ID (e.g., admin)
            const userRes = await query('SELECT id FROM users LIMIT 1');
            const defaultUserId = userRes.rows[0]?.id;

            for (const r of reports) {
                // Map folder ID
                let folderId = null;
                if (r.folder_id) {
                    folderId = folderIdMap.get(r.folder_id);
                }

                await query(
                    `INSERT INTO reports (
                        name, folder_id, dataset_slug, visualization_config, params, created_by
                    ) VALUES ($1, $2, $3, $4, $5, $6)`,
                    [
                        r.name,
                        folderId,
                        r.proc || r.dataset_slug, // 'proc' was legacy key
                        r.visualization_config || { type: r.chart || 'table' }, // Adapter
                        r.params || {},
                        defaultUserId
                    ]
                );
            }
            console.log('✅ Reports migrated.');
        }

        console.log('🎉 Migration Complete!');
        process.exit(0);

    } catch (err) {
        console.error('❌ Migration Failed:', err);
        process.exit(1);
    }
}

migrate();
