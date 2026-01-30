import express from 'express';
import { verifyToken } from '../auth_middleware.mjs';
import AnalyticsService from '../services/analytics_service.mjs';

const router = express.Router();
const analyticsService = new AnalyticsService();

router.use(verifyToken);

// Admin only
router.use((req, res, next) => {
    // Check role - assuming req.user comes from verifyToken
    if (req.user.role !== 'Admin') {
        return res.status(403).json({
            success: false,
            error: 'Admin access required'
        });
    }
    next();
});

/**
 * GET /api/analytics/notifications
 * Get notification statistics
 */
router.get('/notifications', async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const stats = await analyticsService.getNotificationStats(days);

        res.json({ success: true, data: stats });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/analytics/favorites
 * Get favorites statistics
 */
router.get('/favorites', async (req, res) => {
    try {
        const stats = await analyticsService.getFavoritesStats();

        res.json({ success: true, data: stats });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/analytics/popular-reports
 * Get popular reports
 */
router.get('/popular-reports', async (req, res) => {
    try {
        const { limit = 10 } = req.query;
        const reports = await analyticsService.getPopularReports(limit);

        res.json({ success: true, data: reports });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

/**
 * GET /api/analytics/engagement
 * Get user engagement metrics
 */
router.get('/engagement', async (req, res) => {
    try {
        const { days = 30 } = req.query;
        const metrics = await analyticsService.getUserEngagement(days);

        res.json({ success: true, data: metrics });
    } catch (error) {
        res.status(500).json({ success: false, error: error.message });
    }
});

export default router;
