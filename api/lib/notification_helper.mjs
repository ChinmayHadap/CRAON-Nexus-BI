import { getPool } from '../db/mssql_client.mjs';
import NotificationService from '../services/notification_service.mjs';
import { logger } from '../logger.mjs';

/**
 * Generic helper to create a notification
 * Handles DB connection and error suppression internally
 */
export async function createNotification(userId, { type, title, message, link, expiresAt }) {
    try {
        const pool = await getPool();
        const notificationService = new NotificationService(pool);

        await notificationService.createNotification({
            userId,
            type,
            title,
            message,
            link,
            expiresAt
        });
    } catch (error) {
        // Log error but don't fail the calling process
        logger.error({
            userId,
            type,
            error: error.message
        }, 'Failed to create notification');
    }
}

/**
 * Notify user when a report generation is complete
 */
export async function notifyReportComplete(userId, reportName, reportId) {
    await createNotification(userId, {
        type: 'report_complete',
        title: 'Report Generated',
        message: `Your report "${reportName}" has been generated successfully.`,
        link: `/reports/${reportId}/view`
    });
}

/**
 * Notify user when an export is ready for download
 */
export async function notifyExportReady(userId, reportName, exportFormat, downloadUrl) {
    await createNotification(userId, {
        type: 'export_ready',
        title: 'Export Ready',
        message: `Your ${exportFormat.toUpperCase()} export of "${reportName}" is ready for download.`,
        link: downloadUrl
    });
}

/**
 * Notify user when a report is shared with them
 */
export async function notifyReportShared(userId, reportName, reportId, sharedBy) {
    await createNotification(userId, {
        type: 'report_shared',
        title: 'Report Shared With You',
        message: `${sharedBy} has shared the report "${reportName}" with you.`,
        link: `/reports/${reportId}/view`
    });
}

/**
 * Notify user when a scheduled report fails
 */
export async function notifyScheduledReportFailed(userId, reportName, scheduleId, errorMessage) {
    await createNotification(userId, {
        type: 'scheduled_failed',
        title: 'Scheduled Report Failed',
        message: `Your scheduled report "${reportName}" failed to run: ${errorMessage}`,
        link: `/scheduled-reports/${scheduleId}`
    });
}

export default {
    createNotification,
    notifyReportComplete,
    notifyExportReady,
    notifyReportShared,
    notifyScheduledReportFailed
};
