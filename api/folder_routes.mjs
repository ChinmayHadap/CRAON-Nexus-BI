import express from 'express'
import { query } from './db/mssql_client.mjs'

const router = express.Router()
router.use(express.json())

//====================================================================
// Folder Tree Builder
//====================================================================

function buildFolderTree(folders) {
    const folderMap = {}
    const tree = []

    // Create map with all folders
    folders.forEach(f => {
        folderMap[f.id] = { ...f, children: [] }
    })

    // Build hierarchical structure
    folders.forEach(f => {
        if (f.parent_id && folderMap[f.parent_id]) {
            folderMap[f.parent_id].children.push(folderMap[f.id])
        } else {
            // Root level folder
            tree.push(folderMap[f.id])
        }
    })

    return tree
}

//====================================================================
// Helper: Check Permissions
//====================================================================
// For now, simpler RBAC. Finance/Admin = access all.
// Future: Store permissions in DB or logic.
function hasPermission(userRoles, dbFolder) {
    // dbFolder might have 'created_by' etc.
    // For now, allow everything for authenticated users or specific logic
    const roles = (userRoles || '').split(',').map(r => r.trim()).filter(Boolean)
    if (roles.includes('Finance') || roles.includes('Management') || roles.includes('Admin')) return true
    return true // Default open for demo, can restrict later
}


//====================================================================
// Folder CRUD Endpoints (Postgres)
//====================================================================

// GET /api/folders - List all folders as tree structure
router.get('/api/folders', async (req, res) => {
    try {
        const userRoles = req.header('x-user-roles') || 'Finance'
        const result = await query('SELECT * FROM folders ORDER BY name ASC')
        const folders = result.rows

        // Build tree structure
        const tree = buildFolderTree(folders)

        res.json({ folders: tree })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: error.message })
    }
})

// GET /api/folders/:id - Get folder details
router.get('/api/folders/:id', async (req, res) => {
    try {
        const { id } = req.params
        const result = await query('SELECT * FROM folders WHERE id = @p1', [id])

        if (result.rows.length === 0) {
            return res.status(404).json({ error: 'Folder not found' })
        }
        res.json(result.rows[0])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/folders - Create new folder
router.post('/api/folders', async (req, res) => {
    try {
        const { name, description, parent_folder_id, color_tag } = req.body || {}

        if (!name) return res.status(400).json({ error: 'Folder name is required' })

        // Insert
        // Note: We use 'parent_id' in DB schema, but frontend sends 'parent_folder_id'. 
        // We should map it or standardize. Let's map it.
        const parentId = parent_folder_id || null

        const result = await query(
            `INSERT INTO folders (name, description, parent_id, color_tag) 
             OUTPUT Inserted.*
             VALUES (@p1, @p2, @p3, @p4)`,
            [name, description || '', parentId, color_tag || '#6366F1']
        )

        res.json(result.rows[0])
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/folders/:id - Update folder
router.put('/api/folders/:id', async (req, res) => {
    try {
        const { id } = req.params
        const { name, description, color_tag } = req.body || {}

        // Check exist
        const check = await query('SELECT id FROM folders WHERE id = @p1', [id])
        if (check.rows.length === 0) return res.status(404).json({ error: 'Folder not found' })

        // Update fields dynamically? Or simple fixed query
        // Simple fixed query for now, updating all provided
        await query(
            `UPDATE folders SET 
                name = COALESCE(@p1, name),
                description = COALESCE(@p2, description),
                color_tag = COALESCE(@p3, color_tag),
                updated_at = GETDATE()
             WHERE id = @p4`,
            [name, description, color_tag, id]
        )

        const updated = await query('SELECT * FROM folders WHERE id = @p1', [id])
        res.json(updated.rows[0])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/folders/:id - Delete folder
router.delete('/api/folders/:id', async (req, res) => {
    try {
        const { id } = req.params
        const { action = 'move_to_parent' } = req.query

        const check = await query('SELECT * FROM folders WHERE id = @p1', [id])
        if (check.rows.length === 0) return res.status(404).json({ error: 'Folder not found' })

        const folder = check.rows[0]
        const parentId = folder.parent_id

        if (action === 'delete') {
            // Cascade delete handle by DB constraint ON DELETE CASCADE usually?
            // Schema says: parent_id INTEGER REFERENCES folders(id) ON DELETE CASCADE
            // So subfolders will be deleted.
            // Reports? Reports schema: folder_id INTEGER REFERENCES folders(id) ON DELETE SET NULL
            // If we want to delete reports too, we need to do it manually or change schema constraints.
            // The user logic was: delete reports in this folder and subfolders.

            // For now, let's rely on SET NULL or simple delete.
            // If stricter logic needed:
            await query('DELETE FROM folders WHERE id = @p1', [id])
            // Reports referencing this folder will have folder_id set to NULL automatically by Postgres if configured so, 
            // OR we might want to actually delete them? 
            // Previous JS logic: "Delete all reports in this folder and subfolders"
            // That's complex in SQL without recursive deletes or cascading constraints on Reports.
            // Let's assume SET NULL is safer for now (Reports become 'Unfiled').
        } else {
            // move_to_parent
            if (parentId) {
                // Move children
                await query('UPDATE folders SET parent_id = @p1 WHERE parent_id = @p2', [parentId, id])
                // Move reports
                await query('UPDATE reports SET folder_id = @p1 WHERE folder_id = @p2', [parentId, id])
            } else {
                // If no parent (root), just set to null (root)
                await query('UPDATE folders SET parent_id = NULL WHERE parent_id = @p1', [id])
                await query('UPDATE reports SET folder_id = NULL WHERE folder_id = @p1', [id])
            }
            // Delete the folder
            await query('DELETE FROM folders WHERE id = @p1', [id])
        }

        res.json({ ok: true, action })
    } catch (error) {
        console.error(error)
        res.status(500).json({ error: error.message })
    }
})

// GET /api/folders/:id/reports - Get reports in folder
router.get('/api/folders/:id/reports', async (req, res) => {
    try {
        const { id } = req.params
        const result = await query('SELECT id, name, description, folder_id, dataset_id, dataset_slug, dataset_slug as [proc], visualization_config, params, created_by, created_at, updated_at FROM reports WHERE folder_id = @p1 ORDER BY created_at DESC', [id])
        res.json(result.rows)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/reports/:id/move - Move report to folder
router.put('/api/reports/:id/move', async (req, res) => {
    try {
        const { id } = req.params
        const { folder_id } = req.body // destination folder ID

        // Check report exists
        const check = await query('SELECT id FROM reports WHERE id = @p1', [id])
        if (check.rows.length === 0) return res.status(404).json({ error: 'Report not found' })

        // Check folder exists if provided
        if (folder_id) {
            const fCheck = await query('SELECT id FROM folders WHERE id = @p1', [folder_id])
            if (fCheck.rows.length === 0) return res.status(404).json({ error: 'Destination folder not found' })
        }

        await query('UPDATE reports SET folder_id = @p1, updated_at = GETDATE() WHERE id = @p2', [folder_id || null, id])

        const updated = await query('SELECT * FROM reports WHERE id = @p1', [id])
        res.json(updated.rows[0])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

export default router
