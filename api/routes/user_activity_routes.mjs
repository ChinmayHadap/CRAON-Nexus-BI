import express from 'express';
import { verifyToken } from '../auth_middleware.mjs';

const router = express.Router();

// Apply authentication middleware
router.use(verifyToken);

/**
 * GET /user/favorites
 * Returns stub favorites list
 */
router.get('/favorites', (req, res) => {
    const { page = 0, pageSize = 20 } = req.query;
    res.json({
        success: true,
        data: {
            favorites: [],
            total: 0,
            page: parseInt(page),
            pageSize: parseInt(pageSize)
        }
    });
});

/**
 * POST /user/favorites/:reportId
 * Stub add favorite
 */
router.post('/favorites/:reportId', (req, res) => {
    const reportId = parseInt(req.params.reportId);
    res.json({
        success: true,
        data: { reportId, favorited: true }
    });
});

/**
 * DELETE /user/favorites/:reportId
 * Stub remove favorite
 */
router.delete('/favorites/:reportId', (req, res) => {
    const reportId = parseInt(req.params.reportId);
    res.json({
        success: true,
        data: { reportId, favorited: false }
    });
});

/**
 * GET /user/favorites/:reportId/status
 * Stub check favorite status
 */
router.get('/favorites/:reportId/status', (req, res) => {
    const reportId = parseInt(req.params.reportId);
    res.json({
        success: true,
        data: { reportId, isFavorited: false }
    });
});

/**
 * GET /user/recent
 * Returns stub recent views
 */
router.get('/recent', (req, res) => {
    const { limit = 20 } = req.query;
    res.json({
        success: true,
        data: {
            reports: [],
            limit: parseInt(limit)
        }
    });
});

/**
 * POST /user/recent/:reportId
 * Stub record view
 */
router.post('/recent/:reportId', (req, res) => {
    const reportId = parseInt(req.params.reportId);
    res.json({
        success: true,
        data: { reportId, recorded: true }
    });
});

export default router;
