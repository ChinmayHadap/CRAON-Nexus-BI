import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const router = express.Router()
router.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname  = path.dirname(__filename)

const dbDir = path.join(__dirname, 'db')
if (!fs.existsSync(dbDir)) fs.mkdirSync(dbDir, { recursive: true })

const fSaved = path.join(dbDir, 'saved_reports.json')
const fDash  = path.join(dbDir, 'dashboards.json')

const readJSON = (fp, fb) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return fb } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
const nextId = (arr) => String((arr.reduce((m, it) => Math.max(m, Number(it.id) || 0), 0)) + 1)

if (!fs.existsSync(fSaved)) writeJSON(fSaved, [])
if (!fs.existsSync(fDash))  writeJSON(fDash,  [])

router.get('/api/meta/branches', (_q, r) => r.json([{ code:'PUNE' }, { code:'NAGPUR' }, { code:'MUMBAI' }]))
router.get('/api/meta/gstins',   (_q, r) => r.json([{ gstin:'27ABCDE1234F1Z5' }, { gstin:'27PQRSX9876M1Z2' }]))

router.get('/api/reports/saved', (_q, r) => r.json(readJSON(fSaved, [])))
router.post('/api/reports/saved', (q, r) => {
  const { name, proc, params, chart } = q.body || {}
  if (!name || !proc) return r.status(400).json({ error:'name and proc are required' })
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
  const { name } = q.body || {}; if (!name) return r.status(400).json({ error:'name is required' })
  const d = readJSON(fDash, []), id = nextId(d), dash = { id, name, created_at: new Date().toISOString() }
  d.push(dash); writeJSON(fDash, d); r.json(dash)
})
router.put('/api/dashboards/:id', (q, r) => {
  const id = String(q.params.id), { name } = q.body || {}; const d = readJSON(fDash, [])
  const i = d.findIndex(x => String(x.id) === id); if (i < 0) return r.status(404).json({ error:'not found' })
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
  if (!report_id) return r.status(400).json({ error:'report_id required' })
  const fp = widgetsFile(id), w = readJSON(fp, []), wid = nextId(w)
  const widg = { wid, report_id: String(report_id), layout: layout || { x:0, y:0, w:6, h:4 }, added_at: new Date().toISOString() }
  w.push(widg); writeJSON(fp, w); r.json(widg)
})
router.delete('/api/dashboards/:id/widgets/:wid', (q, r) => {
  const fp = widgetsFile(String(q.params.id)); let w = readJSON(fp, []); const before = w.length
  w = w.filter(x => String(x.wid) !== String(q.params.wid)); writeJSON(fp, w); r.json({ ok: true, removed: before - w.length })
})

export default router
