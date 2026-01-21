import express from 'express'
import { verifyToken, requireRole } from './auth_middleware.mjs'
import { scheduleReportJob, removeJob, runJobNow } from './scheduler.mjs'
import { generatePDF } from './pdf_service.mjs'
import { sendEmail, generateReportEmail } from './email_service.mjs'
import { executeParameterizedQuery, executeStoredProcedure } from './db/safe_query_executor.mjs'
import { query } from './db/mssql_client.mjs'

const router = express.Router()
router.use(express.json())

// Helper to execute report data for export
async function fetchReportData(reportId, params) {
    const reportRes = await query('SELECT * FROM reports WHERE id = @p1', [reportId])
    const report = reportRes.rows[0]
    if (!report) throw new Error('Report not found')

    let data = []

    // Parse saved report params
    let reportParams = typeof report.params === 'string' ? JSON.parse(report.params) : (report.params || {})
    // Merge with request params
    const mergedParams = { ...reportParams, ...(params || {}) }

    if (report.dataset_type === 'sql' || (report.dataset_id && String(report.dataset_id).startsWith('sql_'))) {
        const dsId = String(report.dataset_id).replace(/^sql_/, '')
        const dsRes = await query('SELECT sql_text FROM datasets WHERE id = @p1', [dsId])

        if (dsRes.rows.length === 0) throw new Error('Dataset not found')

        const datasetSql = dsRes.rows[0].sql_text
        const results = await executeParameterizedQuery(datasetSql, mergedParams)
        data = results.rows || []
    } else {
        // Fallback
        if (report.proc) {
            // Execute Safe Stored Procedure
            const results = await executeStoredProcedure(report.proc, mergedParams)
            data = results.recordset || []
        }
    }

    // Parse viz config if string
    let vizConfig = report.visualization_config
    try {
        if (typeof vizConfig === 'string') vizConfig = JSON.parse(vizConfig)
    } catch { }

    return {
        name: report.title || report.name,
        description: report.description,
        visualization_config: vizConfig,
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
router.get('/api/scheduled-reports', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const jobsRes = await query('SELECT * FROM scheduled_reports ORDER BY created_at DESC')
        const jobs = jobsRes.rows.map(job => ({
            ...job,
            recipients: safeJsonParse(job.recipients, [])
        }))
        res.json(jobs)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// POST /api/scheduled-reports
router.post('/api/scheduled-reports', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const { report_id, schedule, schedule_description, format, recipients, subject, is_active } = req.body

        if (!report_id || !schedule || !recipients) {
            return res.status(400).json({ error: 'Missing required fields' })
        }

        const recipientsJson = JSON.stringify(Array.isArray(recipients) ? recipients : [recipients])

        const q = `
            INSERT INTO scheduled_reports (report_id, schedule, schedule_description, format, recipients, subject, is_active, created_by)
            OUTPUT INSERTED.*
            VALUES (@p1, @p2, @p3, @p4, @p5, @p6, @p7, @p8)
        `
        const result = await query(q, [
            report_id,
            schedule,
            schedule_description || schedule,
            format || 'pdf',
            recipientsJson,
            subject,
            is_active !== undefined ? (is_active ? 1 : 0) : 1, // Ensure 1/0 for BIT
            req.user.id || 'admin'
        ])

        const newJob = result.rows[0]
        newJob.recipients = safeJsonParse(newJob.recipients, [])

        // Activate schedule
        scheduleReportJob(newJob)

        res.status(201).json(newJob)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// PUT /api/scheduled-reports/:id
router.put('/api/scheduled-reports/:id', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const { id } = req.params
        const updates = req.body

        // Verify exists
        const check = await query('SELECT * FROM scheduled_reports WHERE id = @p1', [id])
        if (check.rows.length === 0) return res.status(404).json({ error: 'Job not found' })

        const current = check.rows[0]

        // Build Update
        // Note: For simplicity, update specific fields if present.
        // Or blindly update params.
        const recipientsJson = updates.recipients ? JSON.stringify(updates.recipients) : current.recipients
        const isActive = updates.is_active !== undefined ? (updates.is_active ? 1 : 0) : current.is_active

        // This is a bit tedious to build dynamic SQL safely without helper.
        // I'll update all fields passed or fallback to current.
        const q = `
            UPDATE scheduled_reports 
            SET report_id = @p1, schedule = @p2, schedule_description = @p3, format = @p4, 
                recipients = @p5, subject = @p6, is_active = @p7, updated_at = GETDATE()
            OUTPUT INSERTED.*
            WHERE id = @p8
        `
        const resUpdate = await query(q, [
            updates.report_id || current.report_id,
            updates.schedule || current.schedule,
            updates.schedule_description || current.schedule_description,
            updates.format || current.format,
            recipientsJson,
            updates.subject || current.subject,
            isActive,
            id
        ])

        const updatedJob = resUpdate.rows[0]
        updatedJob.recipients = safeJsonParse(updatedJob.recipients, [])

        // Refresh schedule
        scheduleReportJob(updatedJob)

        res.json(updatedJob)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

// DELETE /api/scheduled-reports/:id
router.delete('/api/scheduled-reports/:id', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const { id } = req.params

        // Delete executions first? Or Cascade? migration didn't set cascade.
        // Manually delete history
        await query('DELETE FROM report_executions WHERE scheduled_report_id = @p1', [id])
        await query('DELETE FROM scheduled_reports WHERE id = @p1', [id])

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
router.get('/api/scheduled-reports/:id/history', verifyToken, requireRole(['Admin', 'Developer']), async (req, res) => {
    try {
        const { id } = req.params
        const historyRes = await query('SELECT * FROM report_executions WHERE scheduled_report_id = @p1 ORDER BY executed_at DESC', [id])
        const history = historyRes.rows.map(h => ({
            ...h,
            recipients: safeJsonParse(h.recipients, [])
        }))
        res.json(history)
    } catch (error) {
        res.status(500).json({ error: error.message })
    }
})

function safeJsonParse(str, fallback) {
    try {
        return JSON.parse(str)
    } catch {
        return fallback
    }
}

export default router
