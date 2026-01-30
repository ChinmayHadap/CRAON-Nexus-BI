import schedule from 'node-schedule';
import { getPool } from '../db/mssql_client.mjs';
import { logger } from '../logger.mjs';

/**
 * Scheduled job to cleanup old notifications
 * Runs daily at 2:00 AM
 */
export function startNotificationCleanup() {
    // Run daily at 2 AM
    schedule.scheduleJob('0 2 * * *', async () => {
        try {
            logger.info('Starting notification cleanup job...');

            const pool = await getPool();
            const days = process.env.NOTIFICATION_CLEANUP_DAYS || 90;

            const result = await pool.request()
                .input('days', days)
                .query(`
                    DELETE FROM notifications 
                    WHERE created_at < DATEADD(day, -@days, GETDATE())
                `);

            logger.info(`Notification cleanup completed. Deleted ${result.rowsAffected[0]} notifications.`);
        } catch (error) {
            logger.error('Notification cleanup job failed:', error);
        }
    });

    logger.info('Notification cleanup job scheduled (daily at 2:00 AM)');
}
