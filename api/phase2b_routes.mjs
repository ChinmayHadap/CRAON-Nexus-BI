import express from 'express'
import { query } from './db/mssql_client.mjs'
import { validateReportParams, validateSavedReport, validateDashboard } from './validation_schemas.mjs'
import { reportLimiter, exportLimiter } from './rate_limiter.mjs'
import { verifyToken, optionalAuth } from './auth_middleware.mjs'
import { executeParameterizedQuery, QUERY_CONFIG } from './db/safe_query_executor.mjs'
import { buildPaginatedQuery, buildCountQuery } from './sql_utils.mjs'
import {
  getCache,
  setCache,
  generateCacheKey,
  CACHE_TTL
} from './cache_service.mjs'
import { logError } from './logger.mjs'
import { AppError } from './enhanced_error_handler.mjs'
import { logAudit, extractAuditContext } from '../../backend/services/audit_service.mjs';
import { recordView } from '../../backend/services/favorites_service.mjs';

const router = express.Router()
router.use(express.json())

// Export limits (F-006)
const MAX_CSV_ROWS = 10000
const MAX_XLSX_ROWS = 50000

// F-002: Helper to get user role (now relying on verifyToken)
// function getUserRole(req) { ... } removed - usage replaced by req.user.role

// Meta endpoints (Mock for now, or could come from DB)
router.get('/api/meta/branches', (_q, r, next) => r.sendSuccess([{ code: 'PUNE' }, { code: 'NAGPUR' }, { code: 'MUMBAI' }]))
router.get('/api/meta/gstins', (_q, r, next) => r.sendSuccess([{ gstin: '27ABCDE1234F1Z5' }, { gstin: '27PQRSX9876M1Z2' }]))

//====================================================================
// Saved Reports
//====================================================================

router.get('/api/reports/saved', verifyToken, async (req, r, next) => {
  try {
    // Check if client requests pagination (backward compatibility)
    const usePagination = req.query.page !== undefined || req.query.pageSize !== undefined;

    // Parse pagination parameters
    const page = parseInt(req.query.page) || 0;
    const pageSize = parseInt(req.query.pageSize) || 100; // default 100 reports per page
    const sortColumn = req.query.sortColumn || 'created_at';
    const sortDirection = req.query.sortDirection || 'DESC';

    const cacheKey = generateCacheKey('reports_saved', { page, pageSize, sortColumn, sortDirection });

    // Check cache first
    const cached = getCache(cacheKey);
    if (cached) {
      // Return old format if not using pagination
      return r.sendBackwardCompatible(usePagination ? cached : cached.data || cached);
    }

    // Build paginated query
    const baseQuery = 'SELECT id, name, description, folder_id, dataset_id, dataset_slug, dataset_slug as [proc], visualization_config, params, created_by, created_at, updated_at FROM reports';
    const paginatedQuery = buildPaginatedQuery(
      baseQuery,
      page,
      pageSize,
      sortColumn,
      sortDirection
    );

    // Execute query with timeout and result limit
    const res = await executeParameterizedQuery(
      paginatedQuery.sql,
      paginatedQuery.params,
      {
        timeout: QUERY_CONFIG.SHORT_TIMEOUT, // 10 seconds for lookup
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

    // Build response with pagination metadata
    const response = {
      data: res.rows,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
        hasMore: (page + 1) * pageSize < totalCount
      },
      performance: {
        executionTime: res.executionTime,
        rowCount: res.rowCount
      }
    };

    // Cache the result
    setCache(cacheKey, response, CACHE_TTL.REPORTS);

    // Return old format (array) for backward compatibility, new format if pagination requested
    if (usePagination) {
      r.sendPaginated(res.rows, response.pagination);
    } else {
      r.sendBackwardCompatible(res.rows);
    }
  } catch (e) {
    next(e);
  }
})

router.post('/api/reports/saved', verifyToken, async (req, res) => {
  try {
    const { name, proc, params, chart, dataset_id, dataset_type, description, visualization_config, folder_id } = req.body || {}

    if (!name) throw new AppError('VALIDATION_ERROR', 'name is required');

    // Normalize visualization_config so it is stored as a single JSON string
    // Prevents double-stringify when frontend sends as string
    let vizToStore
    if (typeof visualization_config === 'string') {
      // Already JSON string from frontend - use as-is
      vizToStore = visualization_config
    } else {
      // Object or undefined -> stringify once
      vizToStore = JSON.stringify(visualization_config || { type: chart || 'table' })
    }

    const resDb = await query(
      `INSERT INTO reports (
                 name, dataset_slug, params, visualization_config, folder_id, dataset_id, description, created_at, updated_at
             ) OUTPUT Inserted.* VALUES (@p1, @p2, @p3, @p4, @p5, @p6, @p7, GETDATE(), GETDATE())`,
      [
        name,
        proc || null,
        JSON.stringify(params || {}),
        vizToStore,
        folder_id || null,
        dataset_id || null,
        description || ''
      ]
    )

    const newReport = resDb.rows[0];

    // Audit: Log report creation
    await logAudit({
      eventType: 'CREATE',
      entityType: 'report',
      entityId: newReport.id,
      description: `Created report: ${newReport.name}`,
      changes: { after: newReport }
    }, extractAuditContext(req));

    res.sendSuccess(newReport);
  } catch (e) {
    logError(e, { endpoint: req.path }, 'Error in phase2b route')
    next(e);
  }
})

router.delete('/api/reports/saved/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params

    // Get report before deletion for audit log
    const reportRes = await query('SELECT * FROM reports WHERE id = @p1', [id])
    const report = reportRes.rows[0];

    await query('DELETE FROM reports WHERE id = @p1', [id])

    // Audit: Log report deletion
    if (report) {
      await logAudit({
        eventType: 'DELETE',
        entityType: 'report',
        entityId: parseInt(id),
        description: `Deleted report: ${report.name}`,
        changes: { before: report }
      }, extractAuditContext(req));
    }

    res.sendSuccess({ ok: true });
  } catch (e) {
    next(e);
  }
})

//====================================================================
// Dashboards
//====================================================================

router.get('/api/dashboards', verifyToken, async (req, r, next) => {
  try {
    // Check if client requests pagination (backward compatibility)
    const usePagination = req.query.page !== undefined || req.query.pageSize !== undefined;

    // Parse pagination parameters
    const page = parseInt(req.query.page) || 0;
    const pageSize = parseInt(req.query.pageSize) || 50; // default 50 dashboards per page
    const sortColumn = req.query.sortColumn || 'created_at';
    const sortDirection = req.query.sortDirection || 'DESC';

    const cacheKey = generateCacheKey('dashboards', { page, pageSize, sortColumn, sortDirection });

    // Check cache first
    const cached = getCache(cacheKey);
    if (cached) {
      // Return old format if not using pagination
      return r.sendBackwardCompatible(usePagination ? cached : cached.data || cached);
    }

    // Build paginated query
    const baseQuery = 'SELECT * FROM dashboards';
    const paginatedQuery = buildPaginatedQuery(
      baseQuery,
      page,
      pageSize,
      sortColumn,
      sortDirection
    );

    // Execute query with timeout and result limit
    const res = await executeParameterizedQuery(
      paginatedQuery.sql,
      paginatedQuery.params,
      {
        timeout: QUERY_CONFIG.SHORT_TIMEOUT, // 10 seconds
        maxRows: QUERY_CONFIG.LOOKUP_MAX_ROWS, // Max 100 dashboards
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

    // Build response with pagination metadata
    const response = {
      data: res.rows,
      pagination: {
        page,
        pageSize,
        totalCount,
        totalPages: Math.ceil(totalCount / pageSize),
        hasMore: (page + 1) * pageSize < totalCount
      },
      performance: {
        executionTime: res.executionTime,
        rowCount: res.rowCount
      }
    };

    // Cache the result
    setCache(cacheKey, response, CACHE_TTL.DASHBOARDS);

    // Return old format (array) for backward compatibility, new format if pagination requested
    if (usePagination) {
      r.sendPaginated(res.rows, response.pagination);
    } else {
      r.sendBackwardCompatible(res.rows);
    }
  } catch (e) { next(e); }
})

router.post('/api/dashboards', verifyToken, async (req, res) => {
  try {
    const { name } = req.body
    if (!name) throw new AppError('VALIDATION_ERROR', 'name required');
    const resDb = await query('INSERT INTO dashboards (name, created_at) OUTPUT Inserted.* VALUES (@p1, GETDATE())', [name])
    res.sendSuccess(resDb.rows[0]);
  } catch (e) { next(e); }
})

router.put('/api/dashboards/:id', verifyToken, async (req, res) => {
  try {
    const { id } = req.params; const { name } = req.body
    await query('UPDATE dashboards SET name = @p1 WHERE id = @p2', [name, id])
    res.sendSuccess({ id, name });
  } catch (e) { next(e); }
})

router.delete('/api/dashboards/:id', verifyToken, async (req, res) => {
  try {
    await query('DELETE FROM dashboards WHERE id = @p1', [req.params.id])
    res.sendSuccess({ ok: true });
  } catch (e) { next(e); }
})

// Dashboard Widgets
router.get('/api/dashboards/:id/widgets', verifyToken, async (req, res) => {
  try {
    const { id } = req.params
    const rDb = await query('SELECT * FROM dashboard_widgets WHERE dashboard_id = @p1', [id])
    const widgets = rDb.rows.map(w => ({
      wid: w.id, // frontend expects 'wid'
      report_id: w.report_id,
      layout: typeof w.layout === 'string' ? JSON.parse(w.layout) : w.layout,
      added_at: w.added_at
    }))
    res.sendSuccess(widgets);
  } catch (e) { next(e); }
})

router.post('/api/dashboards/:id/widgets', verifyToken, async (req, res) => {
  try {
    const { id } = req.params // dashboard_id
    const { report_id, layout } = req.body

    const resDb = await query(
      `INSERT INTO dashboard_widgets (dashboard_id, report_id, layout) OUTPUT Inserted.id VALUES (@p1, @p2, @p3)`,
      [id, report_id, JSON.stringify(layout || { x: 0, y: 0, w: 6, h: 4 })]
    )

    res.sendSuccess({
      wid: resDb.rows[0].id,
      report_id,
      layout
    });
  } catch (e) { next(e); }
})

router.delete('/api/dashboards/:id/widgets/:wid', verifyToken, async (req, res) => {
  try {
    await query('DELETE FROM dashboard_widgets WHERE id = @p1', [req.params.wid])
    res.sendSuccess({ ok: true });
  } catch (e) { next(e); }
})

//====================================================================
// Dashboard Data Execution
//====================================================================
import { substituteParameters } from './parameter_parser.mjs'
import { generateDashboardCacheKey, generateReportCacheKey } from './cache_service.mjs'
import { isSelectQuery } from './sql_utils.mjs'
import { executeStoredProcedure } from './db/safe_query_executor.mjs'

async function executeReport(reportConfig, paginationOptions = null) {
  // 1. Check if SQL Dataset or legacy 'proc'
  // If 'proc' is set but no dataset_id, we assume execution of that SP.
  // For universal support, we treat 'proc' as a call to 'EXEC {proc} ...' 
  // IF it's not a dataset_id reference.

  let sql = ''
  let wasDatasetFetched = false // Track if SQL came from datasets table

  if (reportConfig.dataset_type === 'sql' || (reportConfig.dataset_id && String(reportConfig.dataset_id).startsWith('sql_'))) {
    // Dataset based (Ad-hoc SQL stored in Datasets table)
    const idParam = String(reportConfig.dataset_id).replace(/^sql_/, '')
    const dsRes = await query('SELECT sql_text FROM datasets WHERE id = @p1', [idParam])
    if (dsRes.rows.length === 0) return { rows: [], totalCount: 0 }
    sql = dsRes.rows[0].sql_text
    wasDatasetFetched = true
  }
  else if (reportConfig.proc) {
    // Check if 'proc' is actually a dataset name (not a direct SP name)
    const datasetCheck = await query('SELECT sql_text, type FROM datasets WHERE name = @p1', [reportConfig.proc])

    if (datasetCheck.rows.length > 0) {
      // It's a dataset! Use the SQL from the dataset
      sql = datasetCheck.rows[0].sql_text
      wasDatasetFetched = true
      // isSelectQuery check moved to execution time
    } else {
      // Legacy/Direct Execution of Stored Procedure from config
      // e.g. reportConfig.proc = 'sp_SalesRegister'
      // We construct: EXEC sp_SalesRegister @FromDate='...', @ToDate='...'
      // We rely on parameter parser to substitute.

      // Basic construction logic:
      // Use implicit parameter markers in the 'proc' string if it contains key "EXEC"
      // else assume it's just the name.
      if (reportConfig.proc.trim().toUpperCase().startsWith('EXEC') || reportConfig.proc.trim().toUpperCase().startsWith('SELECT')) {
        sql = reportConfig.proc
        wasDatasetFetched = true // This has placeholders, needs substitution
      } else {
        // SECURITY FIX: Use safe stored procedure execution
        // It's just a name "sp_SalesRegister"
        // Execute using proper parameterization to prevent SQL injection

        try {
          const result = await executeStoredProcedure(reportConfig.proc, reportConfig.params || {})
          // Return immediately with results - no need to build SQL string
          return { rows: result.recordset || [], totalCount: (result.recordset || []).length }
        } catch (error) {
          logError(error, { proc: report.proc }, 'Stored procedure execution error')
          throw error
        }
      }
    }
  }


  if (!sql) return { rows: [], totalCount: 0 }

  // SECURITY FIX: Use parameterized execution instead of string substitution
  // For SQL from datasets, use executeParameterizedQuery which safely handles parameters

  // F-005: SQL-level pagination for SELECT queries
  const canPaginate = isSelectQuery(sql)
  if (paginationOptions && canPaginate && paginationOptions.page >= 0 && paginationOptions.pageSize > 0) {
    const { page, pageSize, sortColumn, sortDirection } = paginationOptions

    // Build queries with parameterized values
    const countSql = buildCountQuery(sql)
    const paginatedResult = buildPaginatedQuery(sql, page, pageSize, sortColumn, sortDirection)

    if (countSql && paginatedResult) {
      // Merge params: original query params + pagination params
      const mergedParams = {
        ...reportConfig.params || {},
        ...paginatedResult.params
      }

      // Execute Count with parameters
      const countResult = await executeParameterizedQuery(countSql, reportConfig.params || {})
      const totalCount = countResult.rows[0]?.total || 0

      // Execute Paginated with merged parameters
      const resQuery = await executeParameterizedQuery(paginatedResult.sql, mergedParams)

      return {
        rows: resQuery.rows,
        totalCount,
        page,
        pageSize,
        totalPages: Math.ceil(totalCount / pageSize)
      }
    }
  }

  // Execute without pagination using safe parameterized query
  const resQuery = await executeParameterizedQuery(sql, reportConfig.params || {})
  return { rows: resQuery.rows, totalCount: resQuery.rows.length }
}

function formatForChart(rows, visualConfig) {
  if (!rows || rows.length === 0) return { labels: [], datasets: [] }
  const { type = 'table', xAxis, yAxis, series } = visualConfig || {}

  if (type === 'table') return { rows }

  // Basic Chart Formatting
  const labels = [...new Set(rows.map(r => r[xAxis] || 'Unknown'))]
  const data = labels.map(l => rows.filter(r => r[xAxis] === l).reduce((s, x) => s + (Number(x[yAxis]) || 0), 0))

  return {
    labels,
    datasets: [{ label: yAxis, data, backgroundColor: '#7C3AED' }]
  }
}

async function executeWidget(widgetId, params = {}) {
  const wRes = await query('SELECT * FROM dashboard_widgets WHERE id = @p1', [widgetId])
  if (wRes.rows.length === 0) throw new Error('Widget not found')
  const w = wRes.rows[0]

  const rRes = await query('SELECT * FROM reports WHERE id = @p1', [w.report_id])
  if (rRes.rows.length === 0) throw new Error('Report missing')
  const report = rRes.rows[0]

  if (typeof report.params === 'string') report.params = JSON.parse(report.params)
  if (typeof report.visualization_config === 'string') report.visualization_config = JSON.parse(report.visualization_config)

  // Merge params
  const mergedParams = { ...(report.params || {}) }
  if (params.fromDate) mergedParams.FromDate = params.fromDate
  if (params.toDate) mergedParams.ToDate = params.toDate
  if (params.branch) mergedParams.BranchCode = params.branch
  if (params.gstin) mergedParams.GSTIN = params.gstin

  const result = await executeReport({ ...report, params: mergedParams })
  const rows = result.rows || result // Backwards compatibility
  const visualConfig = report.visualization_config || {}
  const chartData = formatForChart(rows, visualConfig)

  return {
    widgetId: w.id,
    reportId: report.id,  // Add reportId for view tracking
    title: report.name,
    visualType: visualConfig.type || 'table',
    data: chartData,
    timestamp: new Date().toISOString()
  }
}

router.get('/api/dashboards/:id/widgets/:wid/data', verifyToken, async (req, res) => {
  try {
    const { wid } = req.params
    const result = await executeWidget(wid, req.query)

    // Record view for the report in this widget (non-blocking)
    if (req.user?.id && result.reportId) {
      recordView(req.user.id, result.reportId).catch(err => {
        logger.warn('Failed to record view', { error: err.message, widgetId: wid });
      });
    }

    res.sendSuccess(result);
  } catch (e) {
    next(e);
  }
})

router.get('/api/dashboards/:id/data', verifyToken, async (req, res) => {
  const { id } = req.params;
  const { fromDate, toDate, branch, gstin, refresh } = req.query

  // Generate cache key using helper function
  const cacheKey = generateDashboardCacheKey(id, { fromDate, toDate, branch, gstin })

  if (refresh !== 'true') {
    const cached = getCache(cacheKey); if (cached) return res.sendSuccess(cached);
  }

  try {
    const dRes = await query('SELECT * FROM dashboards WHERE id = @p1', [id])
    if (dRes.rows.length === 0) throw new AppError('NOT_FOUND', 'Report not found');
    const dashboard = dRes.rows[0]

    const wRes = await query('SELECT * FROM dashboard_widgets WHERE dashboard_id = @p1', [id])
    const widgets = wRes.rows

    const tiles = await Promise.all(widgets.map(async w => {
      try {
        return await executeWidget(w.id, { fromDate, toDate, branch, gstin })
      } catch (e) {
        return { widgetId: w.id, error: e.message }
      }
    }))

    const result = { dashboardId: dashboard.id, name: dashboard.name, tiles }

    // Cache with proper TTL for dashboards
    setCache(cacheKey, result, CACHE_TTL.DASHBOARDS)
    res.sendSuccess(result);

  } catch (e) {
    next(e);
  }
})

// Direct Report Execution (Generic)
//====================================================================
router.post('/api/reports/legacy/:proc/run', verifyToken, reportLimiter, validateReportParams, async (req, res) => {
  console.error('⚠️ PHASE2B HANDLER CAUGHT REQUEST');
  try {
    const { proc } = req.params
    const params = req.body || {}

    // F-005: Extract pagination params from query string or body
    const page = parseInt(req.query.page || req.body._page) || 0
    const pageSize = parseInt(req.query.pageSize || req.body._pageSize) || 0
    const sortColumn = req.query.sortColumn || req.body._sortColumn || null
    const sortDirection = req.query.sortDirection || req.body._sortDirection || 'asc'

    // F-002: Get role from JWT token
    const userRole = req.user?.role || 'Viewer'
    const userEmail = req.user?.email || 'anonymous'

    // Construct config for executor
    const reportConfig = {
      proc,
      params
    }

    // F-005: Pass pagination options if requested
    const paginationOptions = pageSize > 0 ? { page, pageSize, sortColumn, sortDirection } : null
    const result = await executeReport(reportConfig, paginationOptions)

    // Record view if this is a saved report (non-blocking)
    // Check if proc is a report ID or if we can extract report ID
    if (req.user?.id && req.body.report_id) {
      recordView(req.user.id, parseInt(req.body.report_id)).catch(err => {
        logger.warn('Failed to record view', { error: err.message, proc });
      });
    }

    // Return paginated or legacy format
    if (paginationOptions) {
      res.sendSuccess(result);
    } else {
      res.sendSuccess({ rows: result.rows || result });
    }
  } catch (e) {
    logError(e, { reportName: req.params.reportName }, 'Report execution error')
    next(e);
  }
})

// Export endpoint
router.post('/api/reports/:proc/export', verifyToken, exportLimiter, validateReportParams, async (req, res) => {
  try {
    const { proc } = req.params
    const { fmt } = req.query // csv, xlsx, pdf
    const params = req.body || {}

    // Execute report to get data
    const isSqlDataset = proc.startsWith('sql_')
    const reportConfig = {
      proc,
      params,
      dataset_type: isSqlDataset ? 'sql' : 'proc',
      dataset_id: isSqlDataset ? proc : undefined
    }

    // F-006 Fix: Enforce export row limits efficiently
    const maxRows = fmt === 'csv' ? MAX_CSV_ROWS : MAX_XLSX_ROWS

    // Request only up to the limit using SQL pagination
    // use pageSize = maxRows + 1 to check if there are more (if totalCount is not available for some reason)
    // But executeReport returns totalCount.
    const result = await executeReport(reportConfig, { page: 0, pageSize: maxRows, sortColumn: null })

    let rows = []
    let totalCount = 0

    if (result.rows && typeof result.totalCount === 'number') {
      // SQL Pagination was used
      rows = result.rows
      totalCount = result.totalCount
    } else {
      // Legacy/SP execution (fetched all)
      rows = Array.isArray(result) ? result : (result.rows || [])
      totalCount = rows.length
    }

    if (totalCount > maxRows) {
      throw new AppError('VALIDATION_ERROR', `Export limited to ${maxRows} rows for ${fmt?.toUpperCase()}. Your query has ${totalCount} rows. Please refine your filters.`, {
        rowCount: totalCount,
        limit: maxRows
      });
    }

    // Import export utilities
    const { exportToCSV, exportToXLSX, exportToPDF } = await import('./export_utils.mjs')

    if (fmt === 'csv') {
      const csv = exportToCSV(rows)
      res.setHeader('Content-Type', 'text/csv')
      res.setHeader('Content-Disposition', `attachment; filename="${proc}_${Date.now()}.csv"`)
      res.send(csv)
    } else if (fmt === 'xlsx') {
      const workbook = await exportToXLSX(rows)
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="${proc}_${Date.now()}.xlsx"`)
      await workbook.xlsx.write(res)
      res.end()
    } else if (fmt === 'pdf') {
      const doc = exportToPDF(rows)
      res.setHeader('Content-Type', 'application/pdf')
      res.setHeader('Content-Disposition', `attachment; filename="${proc}_${Date.now()}.pdf"`)
      doc.pipe(res)
      doc.end()
    } else {
      throw new AppError('VALIDATION_ERROR', 'Invalid format. Use fmt=csv, fmt=xlsx, or fmt=pdf');
    }
  } catch (e) {
    logError(e, { reportName: req.params.reportName, format: req.params.format }, 'Export error')
    next(e);
  }
})

export default router

