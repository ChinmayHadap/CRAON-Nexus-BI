import sql from 'mssql';
import { logger } from '../logger.mjs';

/**
 * Notification Service
 * Handles all notification-related business logic
 */
class NotificationService {
    constructor(pool) {
        this.pool = pool;
    }

    /**
     * Get unread notification count for a user
     */
    async getUnreadCount(userId) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .query(`
                    SELECT COUNT(*) as count
                    FROM notifications
                    WHERE user_id = @userId
                    AND read_at IS NULL
                    AND (expires_at IS NULL OR expires_at > GETDATE())
                `);

            return result.recordset[0].count;
        } catch (error) {
            logger.error('Error getting unread count:', error);
            throw error;
        }
    }

    /**
     * Get all notifications for a user
     */
    async getNotifications(userId, { page = 0, pageSize = 50, unreadOnly = false }) {
        try {
            const offset = page * pageSize;

            let query = `
                SELECT 
                    id,
                    type,
                    title,
                    message,
                    link,
                    read_at,
                    created_at,
                    expires_at
                FROM notifications
                WHERE user_id = @userId
                AND (expires_at IS NULL OR expires_at > GETDATE())
            `;

            if (unreadOnly) {
                query += ' AND read_at IS NULL';
            }

            query += `
                ORDER BY created_at DESC
                OFFSET @offset ROWS
                FETCH NEXT @pageSize ROWS ONLY
            `;

            const countQuery = `
                SELECT COUNT(*) as total
                FROM notifications
                WHERE user_id = @userId
                AND (expires_at IS NULL OR expires_at > GETDATE())
                ${unreadOnly ? 'AND read_at IS NULL' : ''}
            `;

            const [dataResult, countResult] = await Promise.all([
                this.pool.request()
                    .input('userId', sql.Int, userId)
                    .input('offset', sql.Int, offset)
                    .input('pageSize', sql.Int, pageSize)
                    .query(query),
                this.pool.request()
                    .input('userId', sql.Int, userId)
                    .query(countQuery)
            ]);

            return {
                notifications: dataResult.recordset,
                total: countResult.recordset[0].total,
                page,
                pageSize
            };
        } catch (error) {
            logger.error('Error getting notifications:', error);
            throw error;
        }
    }

    /**
     * Create a new notification
     */
    async createNotification({ userId, type, title, message, link, expiresAt }) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('type', sql.VarChar(50), type)
                .input('title', sql.VarChar(255), title)
                .input('message', sql.VarChar(1000), message)
                .input('link', sql.VarChar(500), link || null)
                .input('expiresAt', sql.DateTime, expiresAt || null)
                .query(`
                    INSERT INTO notifications (user_id, type, title, message, link, expires_at)
                    OUTPUT INSERTED.*
                    VALUES (@userId, @type, @title, @message, @link, @expiresAt)
                `);

            return result.recordset[0];
        } catch (error) {
            logger.error('Error creating notification:', error);
            throw error;
        }
    }

    /**
     * Mark a notification as read
     */
    async markAsRead(notificationId, userId) {
        try {
            const result = await this.pool.request()
                .input('id', sql.Int, notificationId)
                .input('userId', sql.Int, userId)
                .query(`
                    UPDATE notifications
                    SET read_at = GETDATE()
                    OUTPUT INSERTED.*
                    WHERE id = @id AND user_id = @userId AND read_at IS NULL
                `);

            return result.recordset.length > 0;
        } catch (error) {
            logger.error('Error marking notification as read:', error);
            throw error;
        }
    }

    /**
     * Mark all notifications as read for a user
     */
    async markAllAsRead(userId) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .query(`
                    UPDATE notifications
                    SET read_at = GETDATE()
                    WHERE user_id = @userId AND read_at IS NULL
                    AND (expires_at IS NULL OR expires_at > GETDATE())
                `);

            return result.rowsAffected[0];
        } catch (error) {
            logger.error('Error marking all as read:', error);
            throw error;
        }
    }

    /**
     * Delete old notifications (cleanup)
     */
    async cleanup() {
        try {
            const result = await this.pool.request()
                .execute('sp_cleanup_old_notifications');

            return result.recordset[0].deleted_count;
        } catch (error) {
            logger.error('Error cleaning up notifications:', error);
            throw error;
        }
    }
}

export default NotificationService;
