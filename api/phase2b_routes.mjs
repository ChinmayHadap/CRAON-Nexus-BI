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

const fSaved = path.join(dbDir, 'saved_reports.json')
const fDash = path.join(dbDir, 'dashboards.json')

const readJSON = (fp, fb) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return fb } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
const nextId = (arr) => String((arr.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0)) + 1)

if (!fs.existsSync(fSaved)) writeJSON(fSaved, [])
if (!fs.existsSync(fDash)) writeJSON(fDash, [])

router.get('/api/meta/branches', (_q, r) => r.json([{ code: 'PUNE' }, { code: 'NAGPUR' }, { code: 'MUMBAI' }]))
router.get('/api/meta/gstins', (_q, r) => r.json([{ gstin: '27ABCDE1234F1Z5' }, { gstin: '27PQRSX9876M1Z2' }]))

router.get('/api/reports/saved', (_q, r) => r.json(readJSON(fSaved, [])))
router.post('/api/reports/saved', (q, r) => {
  const { name, proc, params, chart } = q.body || {}
  if (!name || !proc) return r.status(400).json({ error: 'name and proc are required' })
  const items = readJSON(fSaved, []), id = nextId(items), now = new Date().toISOString()
  const item = { id, name, proc, params: params || {}, chart: chart || 'table', created_at: now, updated_at: now }
  items.push(item); writeJSON(fSaved, items); r.json(item)
})
router.delete('/api/reports/saved/:id', (q, r) => {
  const id = String(q.params.id); let items = readJSON(fSaved, []); const before = items.length
  items = items.filter(x => String(x.id) !== id); writeJSON(fSaved, items); r.json({ ok: true, removed: before - items.length })
})

router.get('/api/dashboards', (_q, r) => r.json(readJSON(fDash, [])))
router.post('/api/dashboards', (q, r) => {
  const { name } = q.body || {}; if (!name) return r.status(400).json({ error: 'name is required' })
  const d = readJSON(fDash, []), id = nextId(d), dash = { id, name, created_at: new Date().toISOString() }
  d.push(dash); writeJSON(fDash, d); r.json(dash)
})
router.put('/api/dashboards/:id', (q, r) => {
  const id = String(q.params.id), { name } = q.body || {}; const d = readJSON(fDash, [])
  const i = d.findIndex(x => String(x.id) === id); if (i < 0) return r.status(404).json({ error: 'not found' })
  if (name) d[i].name = name; writeJSON(fDash, d); r.json(d[i])
})
router.delete('/api/dashboards/:id', (q, r) => {
  const id = String(q.params.id); let d = readJSON(fDash, []); const before = d.length
  d = d.filter(x => String(x.id) !== id); writeJSON(fDash, d); r.json({ ok: true, removed: before - d.length })
})

const widgetsFile = (id) => path.join(dbDir, `dash_${id}_widgets.json`)
router.get('/api/dashboards/:id/widgets', (q, r) => r.json(readJSON(widgetsFile(String(q.params.id)), [])))
router.post('/api/dashboards/:id/widgets', (q, r) => {
  const id = String(q.params.id), { report_id, layout } = q.body || {}
  if (!report_id) return r.status(400).json({ error: 'report_id required' })
  const fp = widgetsFile(id), w = readJSON(fp, []), wid = nextId(w)
  const widg = { wid, report_id: String(report_id), layout: layout || { x: 0, y: 0, w: 6, h: 4 }, added_at: new Date().toISOString() }
  w.push(widg); writeJSON(fp, w); r.json(widg)
})
router.delete('/api/dashboards/:id/widgets/:wid', (q, r) => {
  const fp = widgetsFile(String(q.params.id)); let w = readJSON(fp, []); const before = w.length
  w = w.filter(x => String(x.wid) !== String(q.params.wid)); writeJSON(fp, w); r.json({ ok: true, removed: before - w.length })
})

//====================================================================
// Dashboard Data API - Returns formatted tile data for live charts
//====================================================================

// Simple in-memory cache for dashboard tile data
const dashboardCache = new Map()
const CACHE_TTL = 5 * 60 * 1000 // 5 minutes

// Chart data formatters
function formatForChart(rows, visualConfig) {
  if (!rows || rows.length === 0) {
    return { labels: [], datasets: [] }
  }

  const { type = 'table', xAxis, yAxis, series } = visualConfig || {}

  if (type === 'table' || !xAxis || !yAxis) {
    return { rows }
  }

  switch (type) {
    case 'bar':
    case 'line':
      return formatCategoryChart(rows, xAxis, yAxis, series)
    case 'pie':
    case 'donut':
      return formatPieChart(rows, xAxis, yAxis)
    default:
      return { rows }
  }
}

function formatCategoryChart(rows, xAxis, yAxis, series) {
  const labels = [...new Set(rows.map(r => r[xAxis]))]

  if (series) {
    // Grouped chart (with series)
    const seriesValues = [...new Set(rows.map(r => r[series]))]
    const datasets = seriesValues.map((seriesVal, idx) => {
      const colors = ['#7C3AED', '#6366F1', '#8B5CF6', '#A78BFA', '#C4B5FD']
      return {
        label: String(seriesVal),
        data: labels.map(label => {
          const matchingRows = rows.filter(r =>
            r[xAxis] === label && r[series] === seriesVal
          )
          return matchingRows.reduce((sum, r) => sum + (Number(r[yAxis]) || 0), 0)
        }),
        backgroundColor: colors[idx % colors.length],
        borderColor: colors[idx % colors.length]
      }
    })
    return { labels, datasets }
  } else {
    // Single dataset
    const data = labels.map(label => {
      const matchingRows = rows.filter(r => r[xAxis] === label)
      return matchingRows.reduce((sum, r) => sum + (Number(r[yAxis]) || 0), 0)
    })
    return {
      labels,
      datasets: [{
        label: yAxis,
        data,
        backgroundColor: '#7C3AED',
        borderColor: '#7C3AED'
      }]
    }
  }
}

function formatPieChart(rows, xAxis, yAxis) {
  const aggregated = {}
  rows.forEach(r => {
    const key = r[xAxis]
    if (!aggregated[key]) aggregated[key] = 0
    aggregated[key] += Number(r[yAxis]) || 0
  })

  const labels = Object.keys(aggregated)
  const data = Object.values(aggregated)
  const colors = ['#7C3AED', '#6366F1', '#8B5CF6', '#A78BFA', '#C4B5FD', '#DDD6FE']

  return {
    labels,
    datasets: [{
      label: yAxis,
      data,
      backgroundColor: colors.slice(0, labels.length),
      borderColor: colors.slice(0, labels.length)
    }]
  }
}

// GET /api/dashboards/:id/data - Fetch and format all tile data
router.get('/api/dashboards/:id/data', (req, res) => {
  const { id } = req.params
  const { fromDate, toDate, branch, gstin } = req.query

  // Check cache
  const cacheKey = `${id}_${JSON.stringify(req.query)}`
  const cached = dashboardCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return res.json(cached.data)
  }

  // Get dashboard
  const dashboards = readJSON(fDash, [])
  const dashboard = dashboards.find(d => String(d.id) === String(id))
  if (!dashboard) {
    return res.status(404).json({ error: 'Dashboard not found' })
  }

  // Get widgets for this dashboard
  const widgets = readJSON(widgetsFile(id), [])

  // Get all saved reports to look up widget report configs
  const savedReports = readJSON(fSaved, [])

  // Execute each widget and format data
  const tiles = widgets.map(widget => {
    try {
      // Find the saved report for this widget
      const report = savedReports.find(r => String(r.id) === String(widget.report_id))
      if (!report) {
        return {
          widgetId: widget.wid,
          error: 'Report not found'
        }
      }

      // Merge dashboard-level slicers with report params
      const params = { ...report.params }
      if (fromDate) params.FromDate = fromDate
      if (toDate) params.ToDate = toDate
      if (branch) params.BranchCode = branch
      if (gstin) params.GSTIN = gstin

      // For demo: Use mock data execution
      // TODO: Call actual report execution with real data
      const mockRows = [
        { BranchCode: 'PUNE', Amount: 850000 },
        { BranchCode: 'NAGPUR', Amount: 720000 },
        { BranchCode: 'MUMBAI', Amount: 680000 }
      ]

      // Format data based on chart type
      const visualConfig = {
        type: report.chart || 'table',
        xAxis: 'BranchCode',
        yAxis: 'Amount'
      }

      const chartData = formatForChart(mockRows, visualConfig)

      return {
        widgetId: widget.wid,
        reportId: report.id,
        title: report.name,
        visualType: visualConfig.type,
        data: chartData,
        timestamp: new Date().toISOString()
      }
    } catch (error) {
      return {
        widgetId: widget.wid,
        error: error.message
      }
    }
  })

  const result = {
    dashboardId: dashboard.id,
    name: dashboard.name,
    tiles
  }

  // Cache result
  dashboardCache.set(cacheKey, { data: result, timestamp: Date.now() })

  res.json(result)
})

export default router
