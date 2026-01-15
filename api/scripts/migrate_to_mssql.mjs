import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { query } from '../db/mssql_client.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DB_DIR = path.join(__dirname, '../../db');
const USERS_FILE = path.join(DB_DIR, 'users.json');
const FOLDERS_FILE = path.join(DB_DIR, 'folders.json');
const REPORTS_FILE = path.join(DB_DIR, 'saved_reports.json');

async function migrate() {
    console.log('🚀 Starting Data Migration (JSON -> MSSQL)...');

    try {
        // 1. Users
        if (fs.existsSync(USERS_FILE)) {
            const users = JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
            for (const u of users) {
                const res = await query('SELECT id FROM users WHERE email = @p1', [u.email]);
                if (res.rows.length === 0) {
                    await query(
                        'INSERT INTO users (email, password_hash, role) VALUES (@p1, @p2, @p3)',
                        [u.email, u.password_hash || 'placeholder', u.role]
                    );
                }
            }
            console.log('✅ Users migrated.');
        }

        // 2. Folders
        const folderIdMap = new Map();
        if (fs.existsSync(FOLDERS_FILE)) {
            const data = JSON.parse(fs.readFileSync(FOLDERS_FILE, 'utf8'));
            const folders = data.folders || [];
            folders.sort((a, b) => (a.parentId || 0) - (b.parentId || 0));

            for (const f of folders) {
                let parentId = null;
                if (f.parentId) parentId = folderIdMap.get(f.parentId);

                // MSSQL Insert Output
                const res = await query(
                    'INSERT INTO folders (name, parent_id, color_tag) OUTPUT Inserted.id VALUES (@p1, @p2, @p3)',
                    [f.name, parentId, f.color || '#6366F1']
                );
                folderIdMap.set(f.id, res.rows[0].id);
            }
            console.log('✅ Folders migrated.');
        }

        // 3. Reports
        if (fs.existsSync(REPORTS_FILE)) {
            const reports = JSON.parse(fs.readFileSync(REPORTS_FILE, 'utf8'));

            // Get Admin ID
            const uRes = await query('SELECT TOP 1 id FROM users');
            const userId = uRes.rows[0]?.id;

            for (const r of reports) {
                let folderId = null;
                if (r.folder_id) folderId = folderIdMap.get(r.folder_id);

                const vizConfig = JSON.stringify(r.visualization_config || { type: r.chart || 'table' });
                const rParams = JSON.stringify(r.params || {});

                await query(
                    `INSERT INTO reports (
                        name, folder_id, dataset_slug, visualization_config, params, created_by
                    ) VALUES (@p1, @p2, @p3, @p4, @p5, @p6)`,
                    [
                        r.name,
                        folderId,
                        r.proc || r.dataset_slug,
                        vizConfig,
                        rParams,
                        userId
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
