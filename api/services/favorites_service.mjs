import sql from 'mssql';
import { logger } from '../logger.mjs';

/**
 * Favorites & Recent Views Service
 * Handles favorites and recent report views
 */
class FavoritesService {
    constructor(pool) {
        this.pool = pool;
    }

    /**
     * Get user's favorite reports
     */
    async getFavorites(userId, { page = 0, pageSize = 20 }) {
        try {
            const offset = page * pageSize;

            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('offset', sql.Int, offset)
                .input('pageSize', sql.Int, pageSize)
                .query(`
                    SELECT 
                        rf.id as favorite_id,
                        rf.created_at as favorited_at,
                        sr.id,
                        sr.name,
                        sr.description,
                        sr.visualization_config as chart,
                        sr.created_at,
                        sr.updated_at,
                        COUNT(*) OVER() as total_count
                    FROM report_favorites rf
                    INNER JOIN reports sr ON rf.report_id = sr.id
                    WHERE rf.user_id = @userId
                    ORDER BY rf.created_at DESC
                    OFFSET @offset ROWS
                    FETCH NEXT @pageSize ROWS ONLY
                `);

            const favorites = result.recordset;
            const total = favorites.length > 0 ? favorites[0].total_count : 0;

            return {
                favorites: favorites.map(f => ({
                    favoriteId: f.favorite_id,
                    favoritedAt: f.favorited_at,
                    report: {
                        id: f.id,
                        name: f.name,
                        description: f.description,
                        chart: f.chart,
                        createdAt: f.created_at,
                        updatedAt: f.updated_at
                    }
                })),
                total,
                page,
                pageSize
            };
        } catch (error) {
            logger.error('Error getting favorites:', error);
            throw error;
        }
    }

    /**
     * Add a report to favorites
     */
    async addFavorite(userId, reportId) {
        try {
            // Check if already favorited
            const check = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('reportId', sql.Int, reportId)
                .query(`
                    SELECT id FROM report_favorites
                    WHERE user_id = @userId AND report_id = @reportId
                `);

            if (check.recordset.length > 0) {
                return { alreadyFavorited: true };
            }

            // Add to favorites
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('reportId', sql.Int, reportId)
                .query(`
                    INSERT INTO report_favorites (user_id, report_id)
                    OUTPUT INSERTED.*
                    VALUES (@userId, @reportId)
                `);

            return result.recordset[0];
        } catch (error) {
            logger.error('Error adding favorite:', error);
            throw error;
        }
    }

    /**
     * Remove a report from favorites
     */
    async removeFavorite(userId, reportId) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('reportId', sql.Int, reportId)
                .query(`
                    DELETE FROM report_favorites
                    WHERE user_id = @userId AND report_id = @reportId
                `);

            return result.rowsAffected[0] > 0;
        } catch (error) {
            logger.error('Error removing favorite:', error);
            throw error;
        }
    }

    /**
     * Check if a report is favorited by user
     */
    async isFavorited(userId, reportId) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('reportId', sql.Int, reportId)
                .query(`
                    SELECT id FROM report_favorites
                    WHERE user_id = @userId AND report_id = @reportId
                `);

            return result.recordset.length > 0;
        } catch (error) {
            logger.error('Error checking favorite:', error);
            throw error;
        }
    }

    /**
     * Get recent report views
     */
    async getRecentViews(userId, { limit = 20 }) {
        try {
            const result = await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('limit', sql.Int, limit)
                .query(`
                    SELECT DISTINCT TOP (@limit)
                        rv.viewed_at,
                        sr.id,
                        sr.name,
                        sr.description,
                        sr.visualization_config as chart
                    FROM report_views rv
                    INNER JOIN reports sr ON rv.report_id = sr.id
                    WHERE rv.user_id = @userId
                    ORDER BY rv.viewed_at DESC
                `);

            return result.recordset;
        } catch (error) {
            logger.error('Error getting recent views:', error);
            throw error;
        }
    }

    /**
     * Record a report view
     */
    async recordView(userId, reportId) {
        try {
            await this.pool.request()
                .input('userId', sql.Int, userId)
                .input('reportId', sql.Int, reportId)
                .execute('sp_record_report_view');

            return true;
        } catch (error) {
            logger.error('Error recording view:', error);
            throw error;
        }
    }
}

export default FavoritesService;
