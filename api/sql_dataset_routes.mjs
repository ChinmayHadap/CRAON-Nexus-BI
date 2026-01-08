import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { validateSQL } from './sql_validator.mjs'
import { parseParameters, substituteParameters } from './parameter_parser.mjs'

const router = express.Router()
router.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbDir = path.join(__dirname, 'db')
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })

const fDatasets = path.join(dbDir, 'sql_datasets.json')

const readJSON = (fp, fb) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return fb } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
const nextId = (arr, prefix = '') => prefix + String((arr.reduce((m, it) => Math.max(m, Number(String(it.id).replace(prefix, '')) || 0), 0)) + 1)

if (!fs.existsSync(fDatasets)) writeJSON(fDatasets, [])

//====================================================================
// RBAC Helper
//====================================================================

function requireAdminOrDeveloper(req, res, next) {
    const userRoles = req.header('x-user-roles') || ''

    if (!userRoles.includes('Admin') && !userRoles.includes('Developer') && !userRoles.includes('Finance')) {
        return res.status(403).json({
            error: 'Access denied. Admin or Developer role required for SQL dataset creation.'
        })
    }

    next()
}

//====================================================================
// SQL Dataset Endpoints
//====================================================================

// POST /api/datasets/sql/validate - Validate SQL and detect parameters
router.post('/api/datasets/sql/validate', requireAdminOrDeveloper, (req, res) => {
    try {
        const { sqlText } = req.body || {}

        if (!sqlText) {
            return res.status(400).json({ error: 'sqlText is required' })
        }

        // Validate SQL
        const validation = validateSQL(sqlText)
        if (!validation.valid) {
            return res.status(400).json({
                valid: false,
                error: validation.error
            })
        }

        // Parse parameters
        const parameters = parseParameters(sqlText)

        res.json({
            valid: true,
            message: validation.message,
            parameters,
            parameterCount: parameters.length
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql - Create new SQL dataset
router.post('/api/datasets/sql', requireAdminOrDeveloper, (req, res) => {
    try {
        const { name, description, sqlText, parameters, tags } = req.body || {}

        // Validate required fields
        if (!name || !sqlText) {
            return res.status(400).json({ error: 'name and sqlText are required' })
        }

        // Validate SQL
        const validation = validateSQL(sqlText)
        if (!validation.valid) {
            return res.status(400).json({ error: validation.error })
        }

        // Use provided parameters or parse them
        const finalParameters = parameters || parseParameters(sqlText)

        const datasets = readJSON(fDatasets, [])
        const id = nextId(datasets, 'sql_')
        const now = new Date().toISOString()

        const dataset = {
            id,
            name,
            title: name,  // For compatibility with existing dataset list
            description: description || '',
            type: 'sql',
            sqlText,
            parameters: finalParameters,
            tags: tags || [],
            created_by: req.header('x-user-email') || 'demo@craon.local',
            created_at: now,
            updated_at: now
        }

        datasets.push(dataset)
        writeJSON(fDatasets, datasets)

        res.json({
            success: true,
            dataset,
            message: 'SQL dataset created successfully'
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/datasets/sql - List all SQL datasets
router.get('/api/datasets/sql', requireAdminOrDeveloper, (req, res) => {
    try {
        const datasets = readJSON(fDatasets, [])
        res.json(datasets)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/datasets/sql/:id - Get SQL dataset by ID
router.get('/api/datasets/sql/:id', requireAdminOrDeveloper, (req, res) => {
    try {
        const { id } = req.params
        const datasets = readJSON(fDatasets, [])
        const dataset = datasets.find(d => String(d.id) === String(id))

        if (!dataset) {
            return res.status(404).json({ error: 'SQL dataset not found' })
        }

        res.json(dataset)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/datasets/sql/:id - Update SQL dataset
router.put('/api/datasets/sql/:id', requireAdminOrDeveloper, (req, res) => {
    try {
        const { id } = req.params
        const { name, description, sqlText, parameters, tags } = req.body || {}

        const datasets = readJSON(fDatasets, [])
        const datasetIndex = datasets.findIndex(d => String(d.id) === String(id))

        if (datasetIndex < 0) {
            return res.status(404).json({ error: 'SQL dataset not found' })
        }

        // If SQL text is being updated, validate it
        if (sqlText) {
            const validation = validateSQL(sqlText)
            if (!validation.valid) {
                return res.status(400).json({ error: validation.error })
            }
        }

        // Update fields
        if (name) datasets[datasetIndex].name = name
        if (name) datasets[datasetIndex].title = name
        if (description !== undefined) datasets[datasetIndex].description = description
        if (sqlText) datasets[datasetIndex].sqlText = sqlText
        if (parameters) datasets[datasetIndex].parameters = parameters
        if (tags) datasets[datasetIndex].tags = tags
        datasets[datasetIndex].updated_at = new Date().toISOString()

        writeJSON(fDatasets, datasets)
        res.json(datasets[datasetIndex])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/datasets/sql/:id - Delete SQL dataset
router.delete('/api/datasets/sql/:id', requireAdminOrDeveloper, (req, res) => {
    try {
        const { id } = req.params
        let datasets = readJSON(fDatasets, [])

        const initialLength = datasets.length
        datasets = datasets.filter(d => String(d.id) !== String(id))

        if (datasets.length === initialLength) {
            return res.status(404).json({ error: 'SQL dataset not found' })
        }

        writeJSON(fDatasets, datasets)
        res.json({ success: true, message: 'SQL dataset deleted' })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql/preview-adhoc - Preview SQL execution without saving
router.post('/api/datasets/sql/preview-adhoc', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { sqlText, parameters } = req.body || {}

        if (!sqlText) {
            return res.status(400).json({ error: 'sqlText is required' })
        }

        // Validate SQL schema/safety
        const validation = validateSQL(sqlText)
        if (!validation.valid) {
            return res.status(400).json({ error: validation.error })
        }

        // Prepare parameter values from defaults
        const paramValues = {}
        if (parameters && Array.isArray(parameters)) {
            parameters.forEach(p => {
                paramValues[p.name] = p.defaultValue
            })
        }

        // Substitute parameters
        const executableSQL = substituteParameters(sqlText, paramValues)

        // Execution logic (mock for now, similar to ID-based preview)
        res.json({
            success: true,
            executableSQL,
            message: 'Ad-hoc preview generated. In production, this would execute the query.',
            rows: [], // Mock empty result for now
            columns: []
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql/:id/preview - Preview SQL execution with parameters
router.post('/api/datasets/sql/:id/preview', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { id } = req.params
        const paramValues = req.body || {}

        // Get dataset
        const datasets = readJSON(fDatasets, [])
        const dataset = datasets.find(d => String(d.id) === String(id))

        if (!dataset) {
            return res.status(404).json({ error: 'SQL dataset not found' })
        }

        // Substitute parameters in SQL
        const executableSQL = substituteParameters(dataset.sqlText, paramValues)

        // Import runQuery from main index (we'll need to expose this)
        // For now, return the SQL that would be executed
        // In production, this would execute against the database

        res.json({
            success: true,
            executableSQL,
            message: 'Preview generated. In production, this would execute the query.',
            note: 'Actual execution requires database integration'
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

export default router
