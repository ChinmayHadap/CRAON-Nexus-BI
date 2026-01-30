import cron from 'node-cron'
import { sendEmail, generateReportEmail } from './email_service.mjs'
import { generatePDF } from './pdf_service.mjs'
import { query } from './db/mssql_client.mjs'
import { executeParameterizedQuery, executeStoredProcedure } from './db/safe_query_executor.mjs'
import { logger, logError } from './logger.mjs'
import { notifyScheduledJob } from '../../backend/services/notification_service.mjs';

const activeJobs = new Map()

export async function initScheduler() {
    // Default enabled unless explicitly disabled
    if (process.env.SCHEDULER_ENABLED === 'false') {
        logger.info('Scheduler is disabled')
        return
    }

    logger.info('Initializing Scheduler...')
    try {
        const result = await query('SELECT * FROM scheduled_reports WHERE is_active = 1')
        const scheduledReports = result.rows || []

        // Clear existing jobs
        activeJobs.forEach(job => job.stop())
        activeJobs.clear()

        // Schedule active jobs
        scheduledReports.forEach(job => {
            scheduleReportJob(job)
        })

        logger.info({ jobCount: activeJobs.size }, `Scheduler started with ${activeJobs.size} active jobs`)
    } catch (error) {
        logError(error, {}, 'Failed to initialize scheduler')
    }
}

export function scheduleReportJob(jobConfig) {
    if (activeJobs.has(jobConfig.id)) {
        activeJobs.get(jobConfig.id).stop()
        activeJobs.delete(jobConfig.id)
    }

    if (!jobConfig.is_active) return

    try {
        if (!cron.validate(jobConfig.schedule)) {
            logger.error({ jobId: jobConfig.id, schedule: jobConfig.schedule }, `Invalid cron expression for job ${jobConfig.id}`)
            return
        }

        const task = cron.schedule(jobConfig.schedule, () => {
            // Pass fresh config or fetch fresh?
            // Best to fetch fresh config in execution to avoid stale data?
            // But jobConfig has the ID.
            // Let's pass jobConfig, and executeScheduledReport will handle lookup if needed.
            // Actually, the original implementation passed jobConfig.
            executeScheduledReport(jobConfig)
        })

        activeJobs.set(jobConfig.id, task)
        logger.info({ jobId: jobConfig.id, schedule: jobConfig.schedule }, `Scheduled report ${jobConfig.id}`)
    } catch (error) {
        logError(error, { jobId: jobConfig.id }, `Failed to schedule job ${jobConfig.id}`)
    }
}

export function removeJob(jobId) {
    if (activeJobs.has(jobId)) {
        activeJobs.get(jobId).stop()
        activeJobs.delete(jobId)
        logger.info({ jobId }, `Removed job ${jobId}`)
    }
}

async function executeScheduledReport(jobConfig) {
    const executionId = Date.now()
    logger.info({ executionId, reportId: jobConfig.report_id, jobId: jobConfig.id }, `Executing scheduled report ${jobConfig.report_id}...`)

    try {
        // 1. Fetch Report Definition
        const reportRes = await query('SELECT * FROM reports WHERE id = @p1', [jobConfig.report_id])
        const report = reportRes.rows[0]

        if (!report) {
            throw new Error(`Report ${jobConfig.report_id} not found`)
        }

        // 2. Execute Data Fetching
        let data = []
        let parameters = typeof report.params === 'string' ? JSON.parse(report.params) : (report.params || {})

        if (report.dataset_type === 'sql' || (report.dataset_id && String(report.dataset_id).startsWith('sql_'))) {
            // SQL Dataset
            // Strip prefix if present
            const dsId = String(report.dataset_id).replace(/^sql_/, '')
            const dsRes = await query('SELECT sql_text FROM datasets WHERE id = @p1', [dsId])

            if (dsRes.rows.length === 0) {
                throw new Error(`Dataset ${report.dataset_id} not found`)
            }

            const datasetSql = dsRes.rows[0].sql_text
            logger.debug({ datasetId: dsId, sql: datasetSql }, 'Running SQL for scheduler')
            const results = await executeParameterizedQuery(datasetSql, parameters)
            data = results.rows || []
        } else {
            // Legacy/SP logic
            // For now assume generic query if proc implies SQL or fail gracefully
            logger.warn({ datasetType: report.dataset_type }, 'Stored Procedure execution not fully implemented in Scheduler for non-SQL datasets')
            // Potentially call executeReport from phase2b_routes?
            // Circular dependency risk.
            // Reuse logic:
            if (report.proc) {
                // Execute Safe Stored Procedure
                const results = await executeStoredProcedure(report.proc, parameters)
                data = results.recordset || []
            }
        }

        if (!data || data.length === 0) {
            logger.warn({ reportName: report.name }, `No data found for report ${report.name}`)
        }

        // 3. Generate Output
        // Need to parse visualization_config if string
        let vizConfig = report.visualization_config
        if (typeof vizConfig === 'string') {
            try { vizConfig = JSON.parse(vizConfig) } catch { }
        }

        const reportData = {
            name: report.title || report.name,
            description: report.description,
            visualization_config: vizConfig,
            data: data
        }

        let attachments = []

        if (jobConfig.format === 'pdf') {
            const pdfBuffer = await generatePDF(reportData, vizConfig)
            attachments.push({
                filename: `${report.name.replace(/[^a-z0-9]/gi, '_')}_${executionId}.pdf`,
                content: pdfBuffer
            })
        }

        // 4. Send Email
        let recipients = jobConfig.recipients
        if (typeof recipients === 'string') {
            try { recipients = JSON.parse(recipients) } catch { recipients = [recipients] }
        }

        if (recipients && recipients.length > 0) {
            const subject = jobConfig.subject || `Scheduled Report: ${report.name}`
            const html = generateReportEmail(report.name, new Date().toLocaleString(), attachments[0]?.filename || 'report')

            await sendEmail(recipients, subject, html, attachments)
        }

        // 5. Log Success
        await logExecution(jobConfig.id, 'success', null, JSON.stringify(recipients))
        logger.info({ jobId: jobConfig.id, recipients }, `Scheduled report ${jobConfig.id} executed successfully`)

        // 6. Notify user of successful execution (non-blocking)
        if (jobConfig.created_by) {
            notifyScheduledJob(
                jobConfig.created_by,
                jobConfig.id,
                jobConfig.subject || report.name,
                'success',
                `Report generated with ${data.length} rows`
            ).catch(err => {
                logger.warn('Failed to send success notification', { error: err.message, jobId: jobConfig.id });
            });
        }

    } catch (error) {
        logError(error, { jobId: jobConfig.id }, `Failed to execute scheduled report ${jobConfig.id}`)
        await logExecution(jobConfig.id, 'failed', error.message, jobConfig.recipients)

        // Notify user of failure (non-blocking)
        if (jobConfig.created_by) {
            notifyScheduledJob(
                jobConfig.created_by,
                jobConfig.id,
                jobConfig.subject || 'Scheduled Report',
                'failed',
                error.message
            ).catch(err => {
                logger.warn('Failed to send failure notification', { error: err.message, jobId: jobConfig.id });
            });
        }
    }
}

async function logExecution(jobId, status, error, recipients) {
    try {
        await query(
            `INSERT INTO report_executions (scheduled_report_id, status, error, recipients)
             VALUES (@p1, @p2, @p3, @p4)`,
            [jobId, status, error, typeof recipients === 'string' ? recipients : JSON.stringify(recipients)]
        )
    } catch (e) {
        logError(e, { jobId, status }, 'Failed to log execution')
    }
}

// Manually run a job immediately
export async function runJobNow(jobId) {
    try {
        const res = await query('SELECT * FROM scheduled_reports WHERE id = @p1', [jobId])
        if (res.rows.length > 0) {
            await executeScheduledReport(res.rows[0])
            return true
        }
    } catch (e) {
        logError(e, { jobId }, 'Failed to run job immediately')
    }
    return false
}
