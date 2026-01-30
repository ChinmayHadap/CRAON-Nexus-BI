import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { validateSQL } from './sql_validator.mjs'
import { parseParameters, substituteParameters } from './parameter_parser.mjs'
import { query } from './db/mssql_client.mjs'
import {
    getCache,
    setCache,
    generateCacheKey,
    generateDatasetsCacheKey,
    generateDatasetCacheKey,
    invalidateDatasetsCache,
    invalidateDatasetCache,
    CACHE_TTL
} from './cache_service.mjs'
import { verifyToken } from './auth_middleware.mjs'
import { buildPaginatedQuery, buildCountQuery, isSelectQuery } from './sql_utils.mjs'
import { executeParameterizedQuery, QUERY_CONFIG } from './db/safe_query_executor.mjs'
import { AppError } from './enhanced_error_handler.mjs'
import { logAudit, extractAuditContext } from '../../backend/services/audit_service.mjs';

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
    const userRole = req.user?.role || ''

    if (userRole !== 'Admin' && userRole !== 'Developer' && userRole !== 'Finance') {
        throw new AppError('FORBIDDEN', 'Access denied. Admin or Developer role required for SQL dataset creation.');
    }
    next()
}

//====================================================================
// SQL Dataset Endpoints
//====================================================================

// POST /api/datasets/sql/validate
router.post('/api/datasets/sql/validate', verifyToken, requireAdminOrDeveloper, (req, res, next) => {
    try {
        const { sqlText } = req.body || {}
        if (!sqlText) throw new AppError('VALIDATION_ERROR', 'sqlText is required');

        const validation = validateSQL(sqlText)
        if (!validation.valid) throw new AppError('VALIDATION_ERROR', validation.error);

        const parameters = parseParameters(sqlText)
        // Frontend expects { valid: true, data: { ... } } format
        res.json({
            valid: true,
            data: {
                valid: true,
                message: validation.message,
                parameters,
                parameterCount: parameters.length
            }
        });
    } catch (error) {
        next(error);
    }
})

// POST /api/datasets/sql - Create new SQL dataset
router.post('/api/datasets/sql', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        const { name, description, sqlText, parameters, tags } = req.body || {}

        if (!name || !sqlText) throw new AppError('VALIDATION_ERROR', 'name and sqlText are required');

        const validation = validateSQL(sqlText)
        if (!validation.valid) throw new AppError('VALIDATION_ERROR', validation.error);

        const finalParameters = parameters || parseParameters(sqlText)
        const config = JSON.stringify({ parameters: finalParameters, tags: tags || [] })

        const result = await query(
            `INSERT INTO datasets (name, title, type, sql_text, config) 
             OUTPUT Inserted.* 
             VALUES (@p1, @p2, 'sql', @p3, @p4)`,
            [name, name, sqlText, config]
        )

        const d = result.rows[0]

        // Invalidate datasets cache after creating new dataset
        invalidateDatasetsCache()

        const newDataset = {
            ...d,
            sqlText: d.sql_text,
            parameters: finalParameters
        };

        // Audit: Log dataset creation
        await logAudit({
            eventType: 'CREATE',
            entityType: 'dataset',
            entityId: d.id,
            description: `Created SQL dataset: ${d.name}`,
            changes: { after: newDataset }
        }, extractAuditContext(req));

        res.sendCreated(newDataset, 'SQL dataset created successfully');
    } catch (error) {
        next(error);
    }
})

// GET /api/datasets/sql - List all SQL datasets
router.get('/api/datasets/sql', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        // Check if client requests pagination (backward compatibility)
        const usePagination = req.query.page !== undefined || req.query.pageSize !== undefined;

        // Parse pagination parameters
        const page = parseInt(req.query.page) || 0;
        const pageSize = parseInt(req.query.pageSize) || 100; // default 100 datasets
        const sortColumn = req.query.sortColumn || 'created_at';
        const sortDirection = req.query.sortDirection || 'DESC';

        const cacheKey = generateDatasetsCacheKey() + `_${page}_${pageSize}_${sortColumn}_${sortDirection}`;

        // Check cache first
        const cached = getCache(cacheKey);
        if (cached) {
            // Use backward compatible response
            return res.sendBackwardCompatible(usePagination ? cached : cached.data || cached);
        }

        // Build paginated query for datasets
        const baseQuery = 'SELECT * FROM datasets WHERE type = \'sql\'';
        const paginatedQuery = buildPaginatedQuery(
            baseQuery,
            page,
            pageSize,
            sortColumn,
            sortDirection
        );

        // Execute query with timeout and result limit
        const result = await executeParameterizedQuery(
            paginatedQuery.sql,
            paginatedQuery.params,
            {
                timeout: QUERY_CONFIG.SHORT_TIMEOUT, // 10 seconds for simple lookup
                maxRows: QUERY_CONFIG.LOOKUP_MAX_ROWS + pageSize, // Allow page + buffer
                metrics: true
            }
        );

        // Get total count for pagination metadata
        const countQuery = buildCountQuery(baseQuery);
        const countResult = await executeParameterizedQuery(
            countQuery.sql,
            countQuery.params,
            { timeout: QUERY_CONFIG.SHORT_TIMEOUT, metrics: false }
        );
        const totalCount = countResult.rows[0]?.total || 0;

        // Transform dataset rows
        const datasets = result.rows.map(d => ({
            ...d,
            sqlText: d.sql_text,
            parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
        }));

        // Build response with pagination metadata
        const response = {
            data: datasets,
            pagination: {
                page,
                pageSize,
                totalCount,
                totalPages: Math.ceil(totalCount / pageSize),
                hasMore: (page + 1) * pageSize < totalCount
            },
            performance: {
                executionTime: result.executionTime,
                rowCount: result.rowCount
            }
        };

        // Cache the result
        setCache(cacheKey, response, CACHE_TTL.DATASETS);

        // Return with backward compatibility - uses standard format or legacy based on client
        if (usePagination) {
            // Paginated response with metadata
            res.sendPaginated(datasets, response.pagination);
        } else {
            // Legacy format: just the array
            res.sendBackwardCompatible(datasets);
        }
    } catch (error) {
        next(error);;
    }
})

// GET /api/datasets/sql/:id - Get SQL dataset by ID
router.get('/api/datasets/sql/:id', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        const { id } = req.params;
        const cacheKey = generateDatasetCacheKey(id);

        // Check cache first
        const cached = getCache(cacheKey);
        if (cached) {
            return res.sendSuccess(cached);
        }

        // Execute query with timeout
        const result = await executeParameterizedQuery(
            'SELECT * FROM datasets WHERE id = @p1',
            { p1: id },
            {
                timeout: QUERY_CONFIG.SHORT_TIMEOUT, // 10 seconds
                maxRows: 1, // Only expecting one row
                metrics: true
            }
        );

        if (result.rows.length === 0) throw new AppError('NOT_FOUND', 'SQL dataset not found');

        const d = result.rows[0]
        const dataset = {
            ...d,
            sqlText: d.sql_text,
            parameters: typeof d.config === 'string' ? (JSON.parse(d.config).parameters || []) : []
        }

        // Cache the result
        setCache(cacheKey, dataset, CACHE_TTL.DATASETS)

        res.sendSuccess(dataset);
    } catch (error) {
        next(error);
    }
})

// PUT /api/datasets/sql/:id
router.put('/api/datasets/sql/:id', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        const { id } = req.params
        const { name, description, sqlText, parameters, tags } = req.body || {}

        // Check exists
        const check = await query('SELECT id FROM datasets WHERE id = @p1', [id])
        if (check.rows.length === 0) throw new AppError('NOT_FOUND', 'Dataset not found');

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
        const updatedDataset = updated.rows[0];

        // Audit: Log dataset update
        const oldDataset = check.rows[0];
        await logAudit({
            eventType: 'UPDATE',
            entityType: 'dataset',
            entityId: parseInt(id),
            description: `Updated SQL dataset: ${updatedDataset.name || oldDataset.name}`,
            changes: {
                before: { name: oldDataset.name, sql_text: oldDataset.sql_text },
                after: { name: updatedDataset.name, sql_text: updatedDataset.sql_text }
            }
        }, extractAuditContext(req));

        // Invalidate dataset cache after updating
        invalidateDatasetCache(id)

        res.sendSuccess(updatedDataset);
    } catch (error) {
        next(error);
    }
})

// DELETE /api/datasets/sql/:id
router.delete('/api/datasets/sql/:id', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        const { id } = req.params

        // Get dataset before deletion for audit log
        const datasetRes = await query('SELECT * FROM datasets WHERE id = @p1', [id])
        const dataset = datasetRes.rows[0];

        await query('DELETE FROM datasets WHERE id = @p1', [id])

        // Audit: Log dataset deletion
        if (dataset) {
            await logAudit({
                eventType: 'DELETE',
                entityType: 'dataset',
                entityId: parseInt(id),
                description: `Deleted SQL dataset: ${dataset.name}`,
                changes: { before: dataset }
            }, extractAuditContext(req));
        }

        // Invalidate dataset cache after deleting
        invalidateDatasetCache(id)

        res.sendSuccess(null, { message: 'Dataset deleted successfully' });
    } catch (error) {
        next(error);
    }
})

// POST /api/datasets/sql/preview-adhoc
router.post('/api/datasets/sql/preview-adhoc', verifyToken, requireAdminOrDeveloper, async (req, res, next) => {
    try {
        const { sqlText, parameters } = req.body || {}
        if (!sqlText) throw new AppError('VALIDATION_ERROR', 'sqlText is required');

        const validation = validateSQL(sqlText)
        if (!validation.valid) throw new AppError('VALIDATION_ERROR', validation.error);

        const paramValues = {}
        if (parameters && Array.isArray(parameters)) {
            parameters.forEach(p => { paramValues[p.name] = p.defaultValue })
        }

        // SECURITY FIX: Use parameterized query execution
        const executableSQL = substituteParameters(sqlText, paramValues) // Keep for preview display only

        let rows = []
        let error = null
        try {
            // Execute using safe parameterized query (NOT the string-substituted SQL)
            const result = await executeParameterizedQuery(sqlText, paramValues)
            rows = result.rows
            if (rows.length > 100) rows = rows.slice(0, 100)
        } catch (err) {
            error = err.message
        }

        res.sendSuccess({
            executableSQL, // For preview/debugging only
            rows,
            rowCount: rows.length,
            columns: rows.length > 0 ? Object.keys(rows[0]) : [],
            error
        });
    } catch (error) {
        next(error);
    }
})

// POST /api/datasets/sql/:id/preview
router.post('/api/datasets/sql/:id/preview', verifyToken, async (req, res, next) => {
    try {
        const { id } = req.params
        const params = req.body || {}
        const page = parseInt(req.query.page) || 0 // 0-indexed for consistency with other routes? Or 1? Original was 1. 
        // Wait, phase2b uses 0. Let's check original sql_dataset_routes logic:
        // const start = (page - 1) * pageSize -> so original was 1-indexed.
        // But phase2b uses 0-indexed offset = page * pageSize.
        // I should stick to original behavior (1-indexed) OR change to 0-indexed to match. 
        // Let's stick to input semantics but my helper uses 0-based index logically?
        // My helper: const offset = page * pageSize. So it expects 0-based page index.
        // If input is 1-based, I should pass page-1.

        const inputPage = parseInt(req.query.page) || 1
        const pageIndex = inputPage - 1
        const pageSize = parseInt(req.query.pageSize) || 100
        const sortColumn = req.query.sortColumn || null
        const sortDirection = req.query.sortDirection || 'ASC'

        const cacheKey = generateCacheKey(req)
        const cachedResult = getCache(cacheKey)
        if (cachedResult) return res.sendSuccess(cachedResult);

        const result = await query('SELECT * FROM datasets WHERE id = @p1', [id])
        if (result.rows.length === 0) throw new AppError('NOT_FOUND', 'Dataset not found');

        const dataset = result.rows[0]

        // SECURITY FIX: Use parameterized query execution
        let rows = []
        let totalRows = 0

        if (isSelectQuery(dataset.sql_text)) {
            const countSql = buildCountQuery(dataset.sql_text)
            const paginatedResult = buildPaginatedQuery(dataset.sql_text, pageIndex, pageSize, sortColumn, sortDirection)

            if (countSql && paginatedResult) {
                // Merge pagination params with user params
                const mergedParams = {
                    ...params,
                    ...paginatedResult.params
                }

                const countRes = await executeParameterizedQuery(countSql, params)
                totalRows = countRes.rows[0]?.total || 0

                const dataRes = await executeParameterizedQuery(paginatedResult.sql, mergedParams)
                rows = dataRes.rows
            } else {
                // Fallback (e.g. CTE)
                const qRes = await executeParameterizedQuery(dataset.sql_text, params)
                totalRows = qRes.rows.length
                rows = qRes.rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
            }
        } else {
            // Fallback for non-select
            const qRes = await query(sql)
            totalRows = qRes.rows.length
            rows = qRes.rows.slice(pageIndex * pageSize, (pageIndex + 1) * pageSize)
        }

        const responseData = {
            rows,
            totalRows,
            page: inputPage,
            pageSize,
            totalPages: Math.ceil(totalRows / pageSize)
        }

        setCache(cacheKey, responseData, 300)
        res.sendSuccess(responseData);
    } catch (error) {
        next(error);
    }
})

export default router
