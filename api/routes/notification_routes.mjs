import express from 'express';
import { verifyToken } from '../auth_middleware.mjs';

const router = express.Router();

// Apply authentication middleware
router.use(verifyToken);

/**
 * GET /notifications/unread/count
 * Returns stub unread count
 */
router.get('/unread/count', (req, res) => {
    res.json({
        success: true,
        data: { unreadCount: 0 }
    });
});

/**
 * GET /notifications
 * Returns stub notifications list
 */
router.get('/', (req, res) => {
    const { page = 0, pageSize = 50 } = req.query;
    res.json({
        success: true,
        data: {
            notifications: [],
            total: 0,
            page: parseInt(page),
            pageSize: parseInt(pageSize)
        }
    });
});

/**
 * POST /notifications/:id/read
 * Stub mark as read
 */
router.post('/:id/read', (req, res) => {
    const notificationId = parseInt(req.params.id);
    res.json({
        success: true,
        data: { notificationId, read: true }
    });
});

/**
 * POST /notifications/read-all
 * Stub mark all as read
 */
router.post('/read-all', (req, res) => {
    res.json({
        success: true,
        data: { updatedCount: 0 }
    });
});

export default router;
