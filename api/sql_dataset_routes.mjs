import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { validateSQL } from './sql_validator.mjs'
import { parseParameters, substituteParameters } from './parameter_parser.mjs'
import { query } from './db/mssql_client.mjs'
import { getCache, setCache, generateCacheKey } from './cache_service.mjs'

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

// POST /api/datasets/sql/validate
router.post('/api/datasets/sql/validate', requireAdminOrDeveloper, (req, res) => {
    try {
        const { sqlText } = req.body || {}
        if (!sqlText) return res.status(400).json({ error: 'sqlText is required' })

        const validation = validateSQL(sqlText)
        if (!validation.valid) return res.status(400).json({ valid: false, error: validation.error })

        const parameters = parseParameters(sqlText)
        res.json({ valid: true, message: validation.message, parameters, parameterCount: parameters.length })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql - Create new SQL dataset
router.post('/api/datasets/sql', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { name, description, sqlText, parameters, tags } = req.body || {}

        if (!name || !sqlText) return res.status(400).json({ error: 'name and sqlText are required' })

        const validation = validateSQL(sqlText)
        if (!validation.valid) return res.status(400).json({ error: validation.error })

        const finalParameters = parameters || parseParameters(sqlText)
        const config = JSON.stringify({ parameters: finalParameters, tags: tags || [] })

        const result = await query(
            `INSERT INTO datasets (name, title, type, sql_text, config) 
             OUTPUT Inserted.* 
             VALUES (@p1, @p2, 'sql', @p3, @p4)`,
            [name, name, sqlText, config]
        )

        const d = result.rows[0]
        res.json({
            success: true,
            dataset: {
                ...d,
                sqlText: d.sql_text,
                parameters: finalParameters
            },
            message: 'SQL dataset created successfully'
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/datasets/sql - List all SQL datasets
router.get('/api/datasets/sql', requireAdminOrDeveloper, async (req, res) => {
    try {
        const result = await query('SELECT * FROM datasets WHERE type = \'sql\' ORDER BY created_at DESC')
        const datasets = result.rows.map(d => ({
            ...d,
            sqlText: d.sql_text,
            parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
        }))
        res.json(datasets)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/datasets/sql/:id - Get SQL dataset by ID
router.get('/api/datasets/sql/:id', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { id } = req.params
        const result = await query('SELECT * FROM datasets WHERE id = @p1', [id])

        if (result.rows.length === 0) return res.status(404).json({ error: 'SQL dataset not found' })

        const d = result.rows[0]
        const dataset = {
            ...d,
            sqlText: d.sql_text,
            parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
        }
        res.json(dataset)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/datasets/sql/:id
router.put('/api/datasets/sql/:id', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { id } = req.params
        const { name, description, sqlText, parameters, tags } = req.body || {}

        // Check exists
        const check = await query('SELECT id FROM datasets WHERE id = @p1', [id])
        if (check.rows.length === 0) return res.status(404).json({ error: 'Not found' })

        // Simple validation if sqlText provided
        if (sqlText) {
            const v = validateSQL(sqlText)
            if (!v.valid) return res.status(400).json({ error: v.error })
        }

        // We need to fetch existing to merge config params if needed, or just overwrite?
        // Let's simplified update for MSSQL
        let configStr = null
        if (parameters || tags) {
            // Need to fetch existing config to merge? Or just assume client sent full state?
            // Assuming client sent full state or we just update what provided. 
            // For simplicity in this non-critical path:
            const paramsStr = parameters ? JSON.stringify({ parameters, tags: tags || [] }) : null
            configStr = paramsStr // only if parameters present
        }

        // COALESCE logic in SQL
        await query(`
            UPDATE datasets SET 
                name = COALESCE(@p1, name),
                title = COALESCE(@p1, title),
                sql_text = COALESCE(@p2, sql_text),
                config = COALESCE(@p3, config),
                updated_at = GETDATE()
            WHERE id = @p4
        `, [name, sqlText, configStr, id])

        const updated = await query('SELECT * FROM datasets WHERE id = @p1', [id])
        res.json(updated.rows[0])
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/datasets/sql/:id
router.delete('/api/datasets/sql/:id', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { id } = req.params
        await query('DELETE FROM datasets WHERE id = @p1', [id])
        res.json({ success: true, message: 'Deleted' })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql/preview-adhoc
router.post('/api/datasets/sql/preview-adhoc', requireAdminOrDeveloper, async (req, res) => {
    try {
        const { sqlText, parameters } = req.body || {}
        if (!sqlText) return res.status(400).json({ error: 'sqlText is required' })

        const validation = validateSQL(sqlText)
        if (!validation.valid) return res.status(400).json({ error: validation.error })

        const paramValues = {}
        if (parameters && Array.isArray(parameters)) {
            parameters.forEach(p => { paramValues[p.name] = p.defaultValue })
        }

        const executableSQL = substituteParameters(sqlText, paramValues)

        let rows = []
        let error = null
        try {
            const result = await query(executableSQL)
            rows = result.rows
            if (rows.length > 100) rows = rows.slice(0, 100)
        } catch (err) {
            error = err.message
        }

        res.json({
            success: true,
            executableSQL,
            rows,
            rowCount: rows.length,
            columns: rows.length > 0 ? Object.keys(rows[0]) : [],
            error
        })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/datasets/sql/:id/preview
router.post('/api/datasets/sql/:id/preview', async (req, res) => {
    try {
        const { id } = req.params
        const params = req.body || {}
        const page = parseInt(req.query.page) || 1
        const pageSize = parseInt(req.query.pageSize) || 100

        const cacheKey = generateCacheKey(req)
        const cachedResult = getCache(cacheKey)
        if (cachedResult) return res.json(cachedResult)

        const result = await query('SELECT * FROM datasets WHERE id = @p1', [id])
        if (result.rows.length === 0) return res.status(404).json({ error: 'Not found' })

        const dataset = result.rows[0]
        const sql = substituteParameters(dataset.sql_text, params)

        const qRes = await query(sql)
        const allRows = qRes.rows

        let rows = []
        let totalRows = allRows.length

        if (totalRows > 0) {
            const start = (page - 1) * pageSize
            const end = start + pageSize
            rows = allRows.slice(start, end)
        }

        const responseData = {
            rows,
            totalRows,
            page,
            pageSize,
            totalPages: Math.ceil(totalRows / pageSize)
        }

        setCache(cacheKey, responseData, 300)
        res.json(responseData)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

export default router
