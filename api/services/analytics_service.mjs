import { getPool } from '../db/mssql_client.mjs';
import { logger } from '../logger.mjs';

/**
 * Analytics Service
 * Track and query usage metrics
 */
class AnalyticsService {
    async getPool() {
        return await getPool();
    }

    /**
     * Get notification statistics
     */
    async getNotificationStats(days = 30) {
        try {
            const pool = await this.getPool();
            const result = await pool.request().query(`
                SELECT 
                    type,
                    COUNT(*) as count,
                    SUM(CASE WHEN read_at IS NOT NULL THEN 1 ELSE 0 END) as read_count,
                    AVG(DATEDIFF(MINUTE, created_at, ISNULL(read_at, GETDATE()))) as avg_read_time_mins
                FROM notifications
                WHERE created_at >= DATEADD(day, -${days}, GETDATE())
                GROUP BY type
                ORDER BY count DESC
            `);

            return result.recordset;
        } catch (error) {
            logger.error('Failed to get notification stats:', error);
            throw error;
        }
    }

    /**
     * Get favorites statistics
     */
    async getFavoritesStats() {
        try {
            const pool = await this.getPool();
            const result = await pool.request().query(`
                SELECT 
                    COUNT(DISTINCT user_id) as total_users_with_favorites,
                    COUNT(*) as total_favorites,
                    AVG(favorite_count) as avg_favorites_per_user,
                    MAX(favorite_count) as max_favorites_per_user
                FROM (
                    SELECT user_id, COUNT(*) as favorite_count
                    FROM report_favorites
                    GROUP BY user_id
                ) as user_favorites
            `);

            return result.recordset[0];
        } catch (error) {
            logger.error('Failed to get favorites stats:', error);
            throw error;
        }
    }

    /**
     * Get popular reports (most favorited + most viewed)
     */
    async getPopularReports(limit = 10) {
        try {
            const pool = await this.getPool();
            const result = await pool.request().query(`
                SELECT TOP ${limit}
                    sr.id,
                    sr.name,
                    COUNT(DISTINCT rf.user_id) as favorite_count,
                    COUNT(DISTINCT rv.id) as view_count,
                    (COUNT(DISTINCT rf.user_id) * 2 + COUNT(DISTINCT rv.id)) as popularity_score
                FROM saved_reports sr
                LEFT JOIN report_favorites rf ON sr.id = rf.report_id
                LEFT JOIN report_views rv ON sr.id = rv.report_id 
                    AND rv.viewed_at >= DATEADD(day, -30, GETDATE())
                GROUP BY sr.id, sr.name
                ORDER BY popularity_score DESC
            `);

            return result.recordset;
        } catch (error) {
            logger.error('Failed to get popular reports:', error);
            throw error;
        }
    }

    /**
     * Get user engagement metrics
     */
    async getUserEngagement(days = 30) {
        try {
            const pool = await this.getPool();
            const result = await pool.request().query(`
                SELECT
                    COUNT(DISTINCT user_id) as active_users,
                    AVG(actions_per_user) as avg_actions_per_user,
                    SUM(total_actions) as total_actions
                FROM (
                    SELECT 
                        user_id,
                        COUNT(*) as actions_per_user,
                        COUNT(*) as total_actions
                    FROM (
                        SELECT user_id, created_at FROM report_favorites
                        WHERE created_at >= DATEADD(day, -${days}, GETDATE())
                        UNION ALL
                        SELECT user_id, viewed_at FROM report_views
                        WHERE viewed_at >= DATEADD(day, -${days}, GETDATE())
                    ) as all_actions
                    GROUP BY user_id
                ) as user_stats
            `);

            return result.recordset[0];
        } catch (error) {
            logger.error('Failed to get user engagement:', error);
            throw error;
        }
    }
}

export default AnalyticsService;
