import express from 'express';
import { getPool } from '../db/mssql_client.mjs';

const router = express.Router();

/**
 * Health check endpoint
 * Returns service status and dependencies
 */
router.get('/health', async (req, res) => {
    const health = {
        status: 'healthy',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV,
        dependencies: {}
    };

    // Check database
    try {
        const pool = await getPool();
        await pool.request().query('SELECT 1');
        health.dependencies.database = 'healthy';
    } catch (error) {
        health.status = 'unhealthy';
        health.dependencies.database = 'unhealthy';
        health.error = error.message;
    }

    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
});

/**
 * Readiness check
 * Returns 200 when service is ready to accept traffic
 */
router.get('/ready', async (req, res) => {
    try {
        const pool = await getPool();
        await pool.request().query('SELECT 1');
        res.status(200).json({ ready: true });
    } catch (error) {
        res.status(503).json({ ready: false, error: error.message });
    }
});

/**
 * Liveness check
 * Returns 200 if service is running
 */
router.get('/live', (req, res) => {
    res.status(200).json({ alive: true });
});

export default router;
