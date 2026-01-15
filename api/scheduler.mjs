import cron from 'node-cron'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { sendEmail, generateReportEmail } from './email_service.mjs'
import { generatePDF } from './pdf_service.mjs'
import { runQuery } from './db.mjs'
import { parseParameters, substituteParameters } from './parameter_parser.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

const dbDir = path.join(__dirname, 'db')
const fScheduled = path.join(dbDir, 'scheduled_reports.json')
const fExecutions = path.join(dbDir, 'report_executions.json')
const fSaved = path.join(dbDir, 'saved_reports.json')
const fDatasets = path.join(dbDir, 'sql_datasets.json')

const readJSON = (fp) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return [] } }
const writeJSON = (fp, obj) => fs.writeFileSync(fp, JSON.stringify(obj, null, 2), 'utf8')

const activeJobs = new Map()

export function initScheduler() {
    if (process.env.SCHEDULER_ENABLED !== 'true') {
        console.log('Scheduler is disabled (SCHEDULER_ENABLED != true)')
        return
    }

    console.log('Initializing Scheduler...')
    const scheduledReports = readJSON(fScheduled)

    // Clear existing jobs
    activeJobs.forEach(job => job.stop())
    activeJobs.clear()

    // Schedule active jobs
    scheduledReports.forEach(job => {
        if (job.is_active) {
            scheduleReportJob(job)
        }
    })

    console.log(`Scheduler started with ${activeJobs.size} active jobs`)
}

export function scheduleReportJob(jobConfig) {
    if (activeJobs.has(jobConfig.id)) {
        activeJobs.get(jobConfig.id).stop()
        activeJobs.delete(jobConfig.id)
    }

    if (!jobConfig.is_active) return

    try {
        if (!cron.validate(jobConfig.schedule)) {
            console.error(`Invalid cron expression for job ${jobConfig.id}: ${jobConfig.schedule}`)
            return
        }

        const task = cron.schedule(jobConfig.schedule, () => {
            executeScheduledReport(jobConfig)
        })

        activeJobs.set(jobConfig.id, task)
        console.log(`Scheduled report ${jobConfig.id} (${jobConfig.schedule})`)
    } catch (error) {
        console.error(`Failed to schedule job ${jobConfig.id}:`, error)
    }
}

export function removeJob(jobId) {
    if (activeJobs.has(jobId)) {
        activeJobs.get(jobId).stop()
        activeJobs.delete(jobId)
        console.log(`Removed job ${jobId}`)
    }
}

async function executeScheduledReport(jobConfig) {
    const executionId = Date.now()
    console.log(`Executing scheduled report ${jobConfig.report_id} (Job ${jobConfig.id})...`)

    try {
        // 1. Load Report Definition
        const reports = readJSON(fSaved)
        const report = reports.find(r => String(r.id) === String(jobConfig.report_id))

        if (!report) {
            throw new Error(`Report ${jobConfig.report_id} not found`)
        }

        // 2. Execute Data Fetching
        let data = []
        let parameters = report.parameters || {}

        // Merge job-specific parameters (e.g. dynamic dates) if any
        // TODO: Add support for dynamic date parameters in jobConfig (e.g. "today", "yesterday")

        if (report.dataset_type === 'sql' || (report.dataset_id && String(report.dataset_id).startsWith('sql_'))) {
            // SQL Dataset
            const datasets = readJSON(fDatasets)
            const dataset = datasets.find(d => String(d.id) === String(report.dataset_id))

            if (!dataset) {
                throw new Error(`Dataset ${report.dataset_id} not found`)
            }

            const sql = substituteParameters(dataset.sqlText, parameters)
            const results = await runQuery(sql)
            // SQL.js returns [{columns, values}], we need to convert to object array for charts
            if (results && results.length > 0) {
                const columns = results[0].columns
                data = results[0].values.map(row => {
                    const obj = {}
                    columns.forEach((col, i) => obj[col] = row[i])
                    return obj
                })
            }
        } else {
            // Stored Procedure or Mock
            // Currently using runQuery locally might not support SPs if they are complex logic in API routes
            // Reuse the same logic as API preview if possible.
            // For Phase 4, assuming direct SQL execution or basic query
            console.warn('Stored Procedure execution logging not fully implemented in Scheduler, attempting generic query if configured.')
        }

        if (!data || data.length === 0) {
            console.log(`No data found for report ${report.name}`)
            // Proceed anyway to send "No Data" report?
        }

        // 3. Generate Output
        const reportData = {
            name: report.title || report.name,
            description: report.description,
            visualization_config: report.visualization_config,
            data: data
        }

        let attachments = []

        if (jobConfig.format === 'pdf') {
            const pdfBuffer = await generatePDF(reportData, report.visualization_config)
            attachments.push({
                filename: `${report.name.replace(/[^a-z0-9]/gi, '_')}_${executionId}.pdf`,
                content: pdfBuffer
            })
        }

        // 4. Send Email
        if (jobConfig.recipients && jobConfig.recipients.length > 0) {
            const subject = jobConfig.subject || `Scheduled Report: ${report.name}`
            const html = generateReportEmail(report.name, new Date().toLocaleString(), attachments[0]?.filename || 'report')

            await sendEmail(jobConfig.recipients, subject, html, attachments)
        }

        // 5. Log Success
        logExecution(jobConfig.id, 'success', null, jobConfig.recipients)
        console.log(`Scheduled report ${jobConfig.id} executed successfully.`)

    } catch (error) {
        console.error(`Failed to execute scheduled report ${jobConfig.id}:`, error)
        logExecution(jobConfig.id, 'failed', error.message, jobConfig.recipients)
    }
}

function logExecution(jobId, status, error, recipients) {
    const history = readJSON(fExecutions)
    history.unshift({
        id: Date.now(),
        scheduled_report_id: jobId,
        executed_at: new Date().toISOString(),
        status,
        error: error || null,
        recipients: recipients || []
    })

    // Keep last 1000 logs
    if (history.length > 1000) history.length = 1000

    writeJSON(fExecutions, history)
}

// Manually run a job immediately
export async function runJobNow(jobId) {
    const scheduledReports = readJSON(fScheduled)
    const job = scheduledReports.find(j => String(j.id) === String(jobId))
    if (job) {
        await executeScheduledReport(job)
        return true
    }
    return false
}
