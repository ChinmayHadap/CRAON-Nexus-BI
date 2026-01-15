import express from 'express'
import { query } from './db/mssql_client.mjs'

const router = express.Router()
router.use(express.json())

// Meta endpoints (Mock for now, or could come from DB)
router.get('/api/meta/branches', (_q, r) => r.json([{ code: 'PUNE' }, { code: 'NAGPUR' }, { code: 'MUMBAI' }]))
router.get('/api/meta/gstins', (_q, r) => r.json([{ gstin: '27ABCDE1234F1Z5' }, { gstin: '27PQRSX9876M1Z2' }]))

//====================================================================
// Saved Reports
//====================================================================

router.get('/api/reports/saved', async (_q, r) => {
  try {
    const res = await query('SELECT id, name, description, folder_id, dataset_id, dataset_slug, dataset_slug as [proc], visualization_config, params, created_by, created_at, updated_at FROM reports ORDER BY created_at DESC')
    r.json(res.rows)
  } catch (e) {
    r.status(500).json({ error: e.message })
  }
})

router.post('/api/reports/saved', async (req, res) => {
  try {
    const { name, proc, params, chart, dataset_id, dataset_type, description, visualization_config, folder_id } = req.body || {}

    if (!name) return res.status(400).json({ error: 'name is required' })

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

    res.json(resDb.rows[0])
  } catch (e) {
    console.error(e)
    res.status(500).json({ error: e.message })
  }
})

router.delete('/api/reports/saved/:id', async (req, res) => {
  try {
    const { id } = req.params
    await query('DELETE FROM reports WHERE id = @p1', [id])
    res.json({ ok: true })
  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

//====================================================================
// Dashboards
//====================================================================

router.get('/api/dashboards', async (_q, r) => {
  try {
    const res = await query('SELECT * FROM dashboards ORDER BY created_at DESC')
    r.json(res.rows)
  } catch (e) { r.status(500).json({ error: e.message }) }
})

router.post('/api/dashboards', async (req, res) => {
  try {
    const { name } = req.body
    if (!name) return res.status(400).json({ error: 'name required' })
    const resDb = await query('INSERT INTO dashboards (name, created_at) OUTPUT Inserted.* VALUES (@p1, GETDATE())', [name])
    res.json(resDb.rows[0])
  } catch (e) { r.status(500).json({ error: e.message }) }
})

router.put('/api/dashboards/:id', async (req, res) => {
  try {
    const { id } = req.params; const { name } = req.body
    await query('UPDATE dashboards SET name = @p1 WHERE id = @p2', [name, id])
    res.json({ id, name })
  } catch (e) { r.status(500).json({ error: e.message }) }
})

router.delete('/api/dashboards/:id', async (req, res) => {
  try {
    await query('DELETE FROM dashboards WHERE id = @p1', [req.params.id])
    res.json({ ok: true })
  } catch (e) { r.status(500).json({ error: e.message }) }
})

// Dashboard Widgets
router.get('/api/dashboards/:id/widgets', async (req, res) => {
  try {
    const { id } = req.params
    const rDb = await query('SELECT * FROM dashboard_widgets WHERE dashboard_id = @p1', [id])
    const widgets = rDb.rows.map(w => ({
      wid: w.id, // frontend expects 'wid'
      report_id: w.report_id,
      layout: typeof w.layout === 'string' ? JSON.parse(w.layout) : w.layout,
      added_at: w.added_at
    }))
    res.json(widgets)
  } catch (e) { r.status(500).json({ error: e.message }) }
})

router.post('/api/dashboards/:id/widgets', async (req, res) => {
  try {
    const { id } = req.params // dashboard_id
    const { report_id, layout } = req.body

    const resDb = await query(
      `INSERT INTO dashboard_widgets (dashboard_id, report_id, layout) OUTPUT Inserted.id VALUES (@p1, @p2, @p3)`,
      [id, report_id, JSON.stringify(layout || { x: 0, y: 0, w: 6, h: 4 })]
    )

    res.json({
      wid: resDb.rows[0].id,
      report_id,
      layout
    })
  } catch (e) { r.status(500).json({ error: e.message }) }
})

router.delete('/api/dashboards/:id/widgets/:wid', async (req, res) => {
  try {
    await query('DELETE FROM dashboard_widgets WHERE id = @p1', [req.params.wid])
    res.json({ ok: true })
  } catch (e) { r.status(500).json({ error: e.message }) }
})

//====================================================================
// Dashboard Data Execution
//====================================================================
import { getCache, setCache, generateCacheKey } from './cache_service.mjs'
import { substituteParameters } from './parameter_parser.mjs'

async function executeReport(reportConfig) {
  // 1. Check if SQL Dataset or legacy 'proc'
  // If 'proc' is set but no dataset_id, we assume execution of that SP.
  // For universal support, we treat 'proc' as a call to 'EXEC {proc} ...' 
  // IF it's not a dataset_id reference.

  let sql = ''
  let wasDatasetFetched = false // Track if SQL came from datasets table

  if (reportConfig.dataset_type === 'sql' || (reportConfig.dataset_id && String(reportConfig.dataset_id).startsWith('sql_'))) {
    // Dataset based (Ad-hoc SQL stored in Datasets table)
    const dsRes = await query('SELECT sql_text FROM datasets WHERE id = @p1', [reportConfig.dataset_id])
    if (dsRes.rows.length === 0) return []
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
        // It's just a name "sp_SalesRegister"
        // We will manually format params inline, no substitution needed after

        const paramKeys = Object.keys(reportConfig.params || {})
        const paramList = paramKeys.map(k => {
          const value = reportConfig.params[k]
          let quotedValue
          if (value === null || value === undefined) {
            quotedValue = 'NULL'
          } else if (Array.isArray(value)) {
            quotedValue = value.map(v => typeof v === 'string' ? `'${v.replace(/'/g, "''")}'` : String(v)).join(', ')
            if (quotedValue === '') quotedValue = 'NULL'
          } else if (typeof value === 'string') {
            quotedValue = `'${value.replace(/'/g, "''")}'`
          } else {
            quotedValue = String(value)
          }
          return `@${k} = ${quotedValue}`
        }).join(', ')
        sql = `EXEC ${reportConfig.proc} ${paramList}`
        // wasDatasetFetched remains false - we already formatted params
      }
    }
  }


  if (!sql) return []

  // Apply parameter substitution only if SQL came from dataset or has placeholders
  const finalSql = wasDatasetFetched
    ? substituteParameters(sql, reportConfig.params || {})
    : sql // Already has values inline

  // Execute
  const resQuery = await query(finalSql)
  return resQuery.rows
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

router.get('/api/dashboards/:id/data', async (req, res) => {
  const { id } = req.params;
  const { fromDate, toDate, branch, gstin, refresh } = req.query
  // Generate cache key properly with dashboard ID and query params
  const cacheKey = `dash:${id}:${fromDate || ''}:${toDate || ''}:${branch || ''}:${gstin || ''}`

  if (refresh !== 'true') {
    const cached = getCache(cacheKey); if (cached) return res.json(cached)
  }

  try {
    const dRes = await query('SELECT * FROM dashboards WHERE id = @p1', [id])
    if (dRes.rows.length === 0) return res.status(404).json({ error: 'Not found' })
    const dashboard = dRes.rows[0]

    const wRes = await query('SELECT * FROM dashboard_widgets WHERE dashboard_id = @p1', [id])
    const widgets = wRes.rows

    const tiles = await Promise.all(widgets.map(async w => {
      try {
        const rRes = await query('SELECT * FROM reports WHERE id = @p1', [w.report_id])
        if (rRes.rows.length === 0) return { widgetId: w.id, error: 'Report missing' }
        const report = rRes.rows[0]

        if (typeof report.params === 'string') report.params = JSON.parse(report.params)
        if (typeof report.visualization_config === 'string') report.visualization_config = JSON.parse(report.visualization_config)

        // Merge params
        const params = { ...(report.params || {}) }
        if (fromDate) params.FromDate = fromDate
        if (toDate) params.ToDate = toDate
        if (branch) params.BranchCode = branch
        if (gstin) params.GSTIN = gstin

        const rows = await executeReport({ ...report, params })
        const visualConfig = report.visualization_config || {}
        const chartData = formatForChart(rows, visualConfig)

        return {
          widgetId: w.id,
          title: report.name,
          visualType: visualConfig.type || 'table',
          data: chartData
        }
      } catch (e) {
        return { widgetId: w.id, error: e.message }
      }
    }))

    const result = { dashboardId: dashboard.id, name: dashboard.name, tiles }
    setCache(cacheKey, result, 300)
    res.json(result)

  } catch (e) {
    res.status(500).json({ error: e.message })
  }
})

//====================================================================
// Direct Report Execution (Generic)
//====================================================================
router.post('/api/reports/:proc/run', async (req, res) => {
  try {
    const { proc } = req.params
    const params = req.body || {}
    const { 'x-user-roles': roles, 'x-user-email': email } = req.headers

    // Security check: Ensure proc is allowed or user has permission
    // For now, allow all SPs for authenticated users

    // Construct config for executor
    // Don't hardcode dataset_type - let executeReport determine it
    // by checking if proc exists in datasets table
    const reportConfig = {
      proc, // Could be dataset name like "ap_batch_cost" or SP name like "sp_sales_register"
      params
      // dataset_type intentionally omitted - executeReport will auto-detect
    }

    const rows = await executeReport(reportConfig)
    res.json({ rows })
  } catch (e) {
    console.error('Report execution error:', e)
    console.error('Error stack:', e.stack)
    res.status(500).json({ error: e.message })
  }
})

// Export endpoint
router.post('/api/reports/:proc/export', async (req, res) => {
  try {
    const { proc } = req.params
    const { fmt } = req.query // csv, xlsx, pdf
    const params = req.body || {}

    // Execute report to get data
    const reportConfig = {
      proc,
      params,
      dataset_type: 'proc'
    }

    const rows = await executeReport(reportConfig)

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
      res.status(400).json({ error: 'Invalid format. Use fmt=csv, fmt=xlsx, or fmt=pdf' })
    }
  } catch (e) {
    console.error('Export error:', e)
    res.status(500).json({ error: e.message })
  }
})

export default router

