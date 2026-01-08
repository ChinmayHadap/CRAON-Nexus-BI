import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
router.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbDir = path.join(__dirname, 'db')
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })

const fFolders = path.join(dbDir, 'folders.json')
const fSaved = path.join(dbDir, 'saved_reports.json')

const readJSON = (fp, fb) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return fb } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
const nextId = (arr, prefix = '') => prefix + String((arr.reduce((m, it) => Math.max(m, Number(String(it.id).replace(prefix, '')) || 0), 0)) + 1)

if (!fs.existsSync(fFolders)) writeJSON(fFolders, [])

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
        if (f.parent_folder_id && folderMap[f.parent_folder_id]) {
            folderMap[f.parent_folder_id].children.push(folderMap[f.id])
        } else {
            // Root level folder
            tree.push(folderMap[f.id])
        }
    })

    return tree
}

//====================================================================
// Permission Helpers
//====================================================================

function hasPermission(folder, userRoles, requiredLevel = 'view') {
    if (!folder || !folder.permissions) return true // No permissions = public

    const roles = (userRoles || '').split(',').map(r => r.trim()).filter(Boolean)

    // Finance role has access to everything
    if (roles.includes('Finance')) return true

    for (const role of roles) {
        const perm = folder.permissions[role]
        if (!perm) continue

        if (perm === 'admin') return true
        if (requiredLevel === 'view' && (perm === 'view' || perm === 'edit')) return true
        if (requiredLevel === 'edit' && (perm === 'edit' || perm === 'admin')) return true
    }

    return false
}

//====================================================================
// Folder CRUD Endpoints
//====================================================================

// GET /api/folders - List all folders as tree structure
router.get('/api/folders', (req, res) => {
    try {
        const folders = readJSON(fFolders, [])
        const userRoles = req.header('x-user-roles') || 'Finance'

        // Filter by permissions
        const accessibleFolders = folders.filter(f => hasPermission(f, userRoles, 'view'))

        // Build tree structure
        const tree = buildFolderTree(accessibleFolders)

        res.json({ folders: tree })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/folders/:id - Get folder details
router.get('/api/folders/:id', (req, res) => {
    try {
        const { id } = req.params
        const folders = readJSON(fFolders, [])
        const folder = folders.find(f => String(f.id) === String(id))

        if (!folder) {
            return res.status(404).json({ error: 'Folder not found' })
        }

        const userRoles = req.header('x-user-roles') || 'Finance'
        if (!hasPermission(folder, userRoles, 'view')) {
            return res.status(403).json({ error: 'Access denied' })
        }

        res.json(folder)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/folders - Create new folder
router.post('/api/folders', (req, res) => {
    try {
        const { name, description, parent_folder_id, color_tag } = req.body || {}

        if (!name) {
            return res.status(400).json({ error: 'Folder name is required' })
        }

        const userRoles = req.header('x-user-roles') || 'Finance'
        const folders = readJSON(fFolders, [])

        // Check permission on parent folder
        if (parent_folder_id) {
            const parentFolder = folders.find(f => String(f.id) === String(parent_folder_id))
            if (parentFolder && !hasPermission(parentFolder, userRoles, 'edit')) {
                return res.status(403).json({ error: 'No permission to create subfolder' })
            }
        }

        const id = nextId(folders, 'folder_')
        const now = new Date().toISOString()

        const newFolder = {
            id,
            name,
            description: description || '',
            parent_folder_id: parent_folder_id || null,
            color_tag: color_tag || 'purple',
            created_by: 'demo@craon.local', // TODO: Get from auth
            created_at: now,
            updated_at: now,
            permissions: {
                Finance: 'admin',
                Management: 'view'
            }
        }

        folders.push(newFolder)
        writeJSON(fFolders, folders)

        res.json(newFolder)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/folders/:id - Update folder
router.put('/api/folders/:id', (req, res) => {
    try {
        const { id } = req.params
        const { name, description, color_tag } = req.body || {}

        const folders = readJSON(fFolders, [])
        const folderIndex = folders.findIndex(f => String(f.id) === String(id))

        if (folderIndex < 0) {
            return res.status(404).json({ error: 'Folder not found' })
        }

        const userRoles = req.header('x-user-roles') || 'Finance'
        if (!hasPermission(folders[folderIndex], userRoles, 'edit')) {
            return res.status(403).json({ error: 'No permission to edit folder' })
        }

        if (name) folders[folderIndex].name = name
        if (description !== undefined) folders[folderIndex].description = description
        if (color_tag) folders[folderIndex].color_tag = color_tag
        folders[folderIndex].updated_at = new Date().toISOString()

        writeJSON(fFolders, folders)
        res.json(folders[folderIndex])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/folders/:id - Delete folder
router.delete('/api/folders/:id', (req, res) => {
    try {
        const { id } = req.params
        const { action = 'move_to_parent' } = req.query // 'delete' or 'move_to_parent'

        let folders = readJSON(fFolders, [])
        const folder = folders.find(f => String(f.id) === String(id))

        if (!folder) {
            return res.status(404).json({ error: 'Folder not found' })
        }

        const userRoles = req.header('x-user-roles') || 'Finance'
        if (!hasPermission(folder, userRoles, 'admin')) {
            return res.status(403).json({ error: 'No permission to delete folder' })
        }

        // Find all child folders and reports
        const children = folders.filter(f => String(f.parent_folder_id) === String(id))
        let reports = readJSON(fSaved, [])
        const reportsInFolder = reports.filter(r => String(r.folder_id) === String(id))

        if (action === 'delete') {
            // Delete all child folders recursively
            const toDelete = [id]
            let i = 0
            while (i < toDelete.length) {
                const currentId = toDelete[i]
                const childIds = folders.filter(f => String(f.parent_folder_id) === String(currentId)).map(f => f.id)
                toDelete.push(...childIds)
                i++
            }

            folders = folders.filter(f => !toDelete.includes(f.id))

            // Delete all reports in this folder and subfolders
            reports = reports.filter(r => !toDelete.includes(r.folder_id))
        } else {
            // move_to_parent: Move children to parent
            children.forEach(child => {
                child.parent_folder_id = folder.parent_folder_id
            })

            // Move reports to parent folder
            reportsInFolder.forEach(report => {
                report.folder_id = folder.parent_folder_id
            })

            // Remove the folder
            folders = folders.filter(f => String(f.id) !== String(id))
        }

        writeJSON(fFolders, folders)
        writeJSON(fSaved, reports)

        res.json({ ok: true, action, deleted_reports: action === 'delete' ? reportsInFolder.length : 0 })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/folders/:id/reports - Get reports in folder
router.get('/api/folders/:id/reports', (req, res) => {
    try {
        const { id } = req.params
        const reports = readJSON(fSaved, [])

        const folderReports = reports.filter(r => String(r.folder_id) === String(id))

        res.json(folderReports)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/reports/:id/move - Move report to folder
router.put('/api/reports/:id/move', (req, res) => {
    try {
        const { id } = req.params
        const { folder_id } = req.body || {}

        const reports = readJSON(fSaved, [])
        const reportIndex = reports.findIndex(r => String(r.id) === String(id))

        if (reportIndex < 0) {
            return res.status(404).json({ error: 'Report not found' })
        }

        // Check folder exists
        if (folder_id) {
            const folders = readJSON(fFolders, [])
            const folder = folders.find(f => String(f.id) === String(folder_id))

            if (!folder) {
                return res.status(404).json({ error: 'Folder not found' })
            }

            const userRoles = req.header('x-user-roles') || 'Finance'
            if (!hasPermission(folder, userRoles, 'edit')) {
                return res.status(403).json({ error: 'No permission to add reports to this folder' })
            }
        }

        reports[reportIndex].folder_id = folder_id || null
        reports[reportIndex].updated_at = new Date().toISOString()

        writeJSON(fSaved, reports)
        res.json(reports[reportIndex])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

export default router
