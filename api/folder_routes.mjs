import { logger, logError } from './logger.mjs';
import express from 'express'
import { query } from './db/mssql_client.mjs'
import { verifyToken } from './auth_middleware.mjs'
import {
    getCache,
    setCache,
    CACHE_TTL,
    generateFoldersCacheKey,
    invalidateFoldersCache
} from './cache_service.mjs'
import { AppError } from './enhanced_error_handler.mjs'
import { logAudit, extractAuditContext } from '../../backend/services/audit_service.mjs';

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
//====================================================================
// Helper: Check Permissions
//====================================================================
// Deprecated: hasPermission removed. Use RBAC middleware if needed.


//====================================================================
// Folder CRUD Endpoints (Postgres)
//====================================================================

// GET /api/folders - List all folders as tree structure
router.get('/api/folders', verifyToken, async (req, res, next) => {
    try {
        const userRoles = req.user?.role || 'Viewer'
        const cacheKey = generateFoldersCacheKey()

        // Check cache first
        const cached = getCache(cacheKey)
        if (cached) {
            return res.sendSuccess(cached);
        }

        const result = await query('SELECT * FROM folders ORDER BY name ASC')
        const folders = result.rows

        // Build tree structure
        const tree = buildFolderTree(folders)

        const response = { folders: tree }

        // Cache the result
        setCache(cacheKey, response, CACHE_TTL.FOLDERS)

        res.sendSuccess(response);
    } catch (error) {
        logError(error, { endpoint: req.path }, 'Error in folder routes')
        next(error);
    }
})

// GET /api/folders/:id - Get folder details
router.get('/api/folders/:id', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const result = await query('SELECT * FROM folders WHERE id = @p1', [id])

        if (result.rows.length === 0) {
            throw new AppError('NOT_FOUND', 'Folder not found');
        }
        res.sendSuccess(result.rows[0]);
    } catch (error) {
        next(error);
    }
})

// POST /api/folders - Create new folder
router.post('/api/folders', verifyToken, async (req, res, next) => {
    try {
        const { name, description, parent_folder_id, color_tag } = req.body || {}

        if (!name) throw new AppError('VALIDATION_ERROR', 'Folder name is required');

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

        // Invalidate folders cache after creating new folder
        invalidateFoldersCache()

        const newFolder = result.rows[0];

        // Audit: Log folder creation
        await logAudit({
            eventType: 'CREATE',
            entityType: 'folder',
            entityId: newFolder.id,
            description: `Created folder: ${newFolder.name}`,
            changes: { after: newFolder }
        }, extractAuditContext(req));

        res.sendSuccess(newFolder);
    } catch (error) {
        logError(error, { endpoint: req.path }, 'Error in folder routes')
        next(error);
    }
})

// PUT /api/folders/:id - Update folder
router.put('/api/folders/:id', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const { name, description, color_tag } = req.body || {}

        // Check exist
        const check = await query('SELECT id FROM folders WHERE id = @p1', [id])
        if (check.rows.length === 0) throw new AppError('NOT_FOUND', 'Folder not found');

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
        const updatedFolder = updated.rows[0];

        // Audit: Log folder update
        const oldFolder = check.rows[0];
        await logAudit({
            eventType: 'UPDATE',
            entityType: 'folder',
            entityId: updatedFolder.id,
            description: `Updated folder: ${updatedFolder.name}`,
            changes: {
                before: { name: oldFolder.name, description: oldFolder.description, color_tag: oldFolder.color_tag },
                after: { name: updatedFolder.name, description: updatedFolder.description, color_tag: updatedFolder.color_tag }
            }
        }, extractAuditContext(req));

        // Invalidate folders cache after updating folder
        invalidateFoldersCache()

        res.sendSuccess(updatedFolder);
    } catch (error) {
        next(error);
    }
})

// DELETE /api/folders/:id - Delete folder
router.delete('/api/folders/:id', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const { action = 'move_to_parent' } = req.query

        const check = await query('SELECT * FROM folders WHERE id = @p1', [id])
        if (check.rows.length === 0) throw new AppError('NOT_FOUND', 'Folder not found');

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

        // Audit: Log folder deletion
        await logAudit({
            eventType: 'DELETE',
            entityType: 'folder',
            entityId: parseInt(id),
            description: `Deleted folder: ${folder.name} (action: ${action})`,
            changes: { before: folder }
        }, extractAuditContext(req));

        // Invalidate folders cache after deleting folder
        invalidateFoldersCache()

        res.sendSuccess({ ok: true, action }, { message: 'Folder deleted successfully' });
    } catch (error) {
        logError(error, { endpoint: req.path }, 'Error in folder routes')
        next(error);
    }
})

// GET /api/folders/:id/reports - Get reports in folder
router.get('/api/folders/:id/reports', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const result = await query('SELECT id, name, description, folder_id, dataset_id, dataset_slug, dataset_slug as [proc], visualization_config, params, created_by, created_at, updated_at FROM reports WHERE folder_id = @p1 ORDER BY created_at DESC', [id])
        res.sendSuccess(result.rows);
    } catch (error) {
        next(error);
    }
})

// PUT /api/reports/:id/move - Move report to folder
router.put('/api/reports/:id/move', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const { folder_id } = req.body // destination folder ID

        // Check report exists
        const check = await query('SELECT id FROM reports WHERE id = @p1', [id])
        if (check.rows.length === 0) throw new AppError('NOT_FOUND', 'Report not found');

        // Check folder exists if provided
        if (folder_id) {
            const fCheck = await query('SELECT id FROM folders WHERE id = @p1', [folder_id])
            if (fCheck.rows.length === 0) throw new AppError('NOT_FOUND', 'Destination folder not found');
        }

        await query('UPDATE reports SET folder_id = @p1, updated_at = GETDATE() WHERE id = @p2', [folder_id || null, id])

        const updated = await query('SELECT * FROM reports WHERE id = @p1', [id])
        res.sendSuccess(updated.rows[0]);
    } catch (error) {
        next(error);
    }
})

export default router
