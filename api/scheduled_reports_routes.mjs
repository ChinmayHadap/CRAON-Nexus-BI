import express from 'express'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { verifyToken, requireRole } from './auth_middleware.mjs'
import { scheduleReportJob, removeJob, runJobNow } from './scheduler.mjs'
import { generatePDF } from './pdf_service.mjs'
import { sendEmail, generateReportEmail } from './email_service.mjs'
import { parseParameters, substituteParameters } from './parameter_parser.mjs'
import { runQuery } from './db.mjs'

const router = express.Router()
router.use(express.json())

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbDir = path.join(__dirname, 'db')
const fScheduled = path.join(dbDir, 'scheduled_reports.json')
const fExecutions = path.join(dbDir, 'report_executions.json')
const fDatasets = path.join(dbDir, 'sql_datasets.json')
const fSaved = path.join(dbDir, 'saved_reports.json')

const readJSON = (fp) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return [] } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')
const nextId = (arr) => (arr.reduce((m, it) => Math.max(m, it.id || 0), 0)) + 1

// Helper to execute report data for export
async function fetchReportData(reportId, params) {
    const reports = readJSON(fSaved)
    const report = reports.find(r => String(r.id) === String(reportId))
    if (!report) throw new Error('Report not found')

    let data = []

    if (report.dataset_type === 'sql' || (report.dataset_id && String(report.dataset_id).startsWith('sql_'))) {
        const datasets = readJSON(fDatasets)
        const dataset = datasets.find(d => String(d.id) === String(report.dataset_id))
        if (!dataset) throw new Error('Dataset not found')

        const sql = substituteParameters(dataset.sqlText, params || report.params || {})
        const results = await runQuery(sql)
        if (results && results.length > 0) {
            const columns = results[0].columns
            data = results[0].values.map(row => {
                const obj = {}
                columns.forEach((col, i) => obj[col] = row[i])
                return obj
            })
        }
    } else {
        // Fallback or SP logic (simplified)
        // Ideally we call the SP runner
        data = []
    }

    return {
        name: report.title || report.name,
        description: report.description,
        visualization_config: report.visualization_config,
        data: data
    }
}

// POST /api/reports/export/pdf - Generate PDF
router.post('/api/reports/export/pdf', verifyToken, async (req, res) => {
    try {
        const { report_id, parameters } = req.body
        const reportData = await fetchReportData(report_id, parameters)

        const pdfBuffer = await generatePDF(reportData, reportData.visualization_config)

        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', `attachment; filename="${reportData.name}.pdf"`)
        res.send(pdfBuffer)
    } catch (error) {
        console.error('PDF Export Error:', error)
        res.status(500).json({ error: error.message })
    }
})

// POST /api/reports/email - Email Report
router.post('/api/reports/email', verifyToken, async (req, res) => {
    try {
        const { report_id, parameters, recipients, format } = req.body
        const reportData = await fetchReportData(report_id, parameters)

        const pdfBuffer = await generatePDF(reportData, reportData.visualization_config)

        await sendEmail(
            recipients,
            `Report: ${reportData.name}`,
            generateReportEmail(reportData.name, new Date().toLocaleString(), 'report.pdf'),
            [{ filename: `${reportData.name}.pdf`, content: pdfBuffer }]
        )

        res.json({ success: true, message: 'Email sent successfully' })
    } catch (error) {
        console.error('Email Error:', error)
        res.status(500).json({ error: error.message })
    }
})

// GET /api/scheduled-reports
router.get('/api/scheduled-reports', verifyToken, requireRole(['Admin', 'Developer']), (req, res) => {
    try {
        const jobs = readJSON(fScheduled)
        res.json(jobs)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/scheduled-reports
router.post('/api/scheduled-reports', verifyToken, requireRole(['Admin', 'Developer']), (req, res) => {
    try {
        const { report_id, schedule, schedule_description, format, recipients, subject, is_active } = req.body

        if (!report_id || !schedule || !recipients) {
            return res.status(400).json({ error: 'Missing required fields' })
        }

        const jobs = readJSON(fScheduled)
        const newJob = {
            id: nextId(jobs),
            report_id,
            schedule,
            schedule_description: schedule_description || schedule,
            format: format || 'pdf',
            recipients: Array.isArray(recipients) ? recipients : [recipients],
            subject,
            is_active: is_active !== undefined ? is_active : true,
            created_by: req.user.id,
            created_at: new Date().toISOString()
        }

        jobs.push(newJob)
        writeJSON(fScheduled, jobs)

        // Activate schedule
        scheduleReportJob(newJob)

        res.status(201).json(newJob)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/scheduled-reports/:id
router.put('/api/scheduled-reports/:id', verifyToken, requireRole(['Admin', 'Developer']), (req, res) => {
    try {
        const { id } = req.params
        const updates = req.body

        const jobs = readJSON(fScheduled)
        const index = jobs.findIndex(j => String(j.id) === String(id))

        if (index === -1) {
            return res.status(404).json({ error: 'Job not found' })
        }

        const updatedJob = { ...jobs[index], ...updates, updated_at: new Date().toISOString() }
        jobs[index] = updatedJob
        writeJSON(fScheduled, jobs)

        // Refresh schedule
        scheduleReportJob(updatedJob)

        res.json(updatedJob)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/scheduled-reports/:id
router.delete('/api/scheduled-reports/:id', verifyToken, requireRole(['Admin', 'Developer']), (req, res) => {
    try {
        const { id } = req.params
        let jobs = readJSON(fScheduled)

        if (!jobs.find(j => String(j.id) === String(id))) {
            return res.status(404).json({ error: 'Job not found' })
        }

        jobs = jobs.filter(j => String(j.id) !== String(id))
        writeJSON(fScheduled, jobs)

        // Stop job
        removeJob(id)

        res.json({ message: 'Job deleted' })
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/scheduled-reports/:id/run
router.post('/api/scheduled-reports/:id/run', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const { id } = req.params
        const success = await runJobNow(id)

        if (success) {
            res.json({ message: 'Job executed successfully' })
        } else {
            res.status(404).json({ error: 'Job not found' })
        }
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// GET /api/scheduled-reports/:id/history
router.get('/api/scheduled-reports/:id/history', verifyToken, requireRole(['Admin', 'Developer']), (req, res) => {
    try {
        const { id } = req.params
        const history = readJSON(fExecutions)
        const jobHistory = history.filter(h => String(h.scheduled_report_id) === String(id))

        res.json(jobHistory)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

export default router
