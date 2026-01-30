
import express from 'express';
import { getPool } from '../db/mssql_client.mjs';
// Auth handled internally or via index.js chains
import jwt from 'jsonwebtoken';
import { logger } from '../logger.mjs';

const router = express.Router();

// Internal Auth Middleware
const internalAuth = (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.status(401).json({ success: false, error: 'No token provided' });

    const token = authHeader.split(' ')[1];
    if (!token) return res.status(401).json({ success: false, error: 'Bearer token missing' });

    try {
        const secret = process.env.JWT_SECRET || 'craon-nexus-secret-key';
        const decoded = jwt.verify(token, secret);
        req.user = decoded;
        next();
    } catch (err) {
        return res.status(401).json({ success: false, error: 'Invalid token: ' + err.message });
    }
};

// GET /saved - Fetch all saved reports
router.get('/saved', internalAuth, async (req, res) => {
    try {
        const pool = await getPool();
        const result = await pool.request().query('SELECT id, name, description, dataset_id, dataset_slug, params FROM reports ORDER BY name');

        const reports = result.recordset.map(r => {
            if (r.params && typeof r.params === 'string') {
                try { r.params = JSON.parse(r.params); } catch (e) { r.params = []; }
            }
            return r;
        });

        res.json({ success: true, data: reports });
    } catch (err) {
        logger.error({ err }, 'Error fetching saved reports');
        res.status(500).json({ success: false, error: err.message });
    }
});

// POST /:id/run - Run a specific report
router.post('/:id/run', internalAuth, async (req, res) => {
    const reportId = req.params.id;
    const method = req.method;

    logger.info(`🚀 [Report] Executing report ${reportId} via ${method}`);

    try {
        const pool = await getPool();

        // 1. Fetch Report Definition
        const reportResult = await pool.request()
            .input('id', reportId)
            .query('SELECT id, name, dataset_id, dataset_slug, params FROM reports WHERE id = @id');

        if (reportResult.recordset.length === 0) {
            return res.status(404).json({ success: false, error: 'Report not found' });
        }

        const report = reportResult.recordset[0];

        // 2. Determine SQL
        let sqlText = null;

        // Try ID first
        if (report.dataset_id) {
            const dsIdRaw = String(report.dataset_id).replace(/^sql_/, '');
            if (/^\d+$/.test(dsIdRaw)) {
                const dsId = parseInt(dsIdRaw);
                const dsResult = await pool.request()
                    .input('dsId', dsId)
                    .query('SELECT sql_text FROM datasets WHERE id = @dsId');

                if (dsResult.recordset.length > 0) {
                    sqlText = dsResult.recordset[0].sql_text;
                }
            }
        }

        // Try Slug/Name fallback
        if (!sqlText && report.dataset_slug) {
            const dsResult = await pool.request()
                .input('dsName', report.dataset_slug)
                .query('SELECT sql_text FROM datasets WHERE name = @dsName OR title = @dsName');

            if (dsResult.recordset.length > 0) {
                sqlText = dsResult.recordset[0].sql_text;
            }
        }

        if (!sqlText) {
            return res.status(400).json({
                success: false,
                error: 'Report has no executable query defined.'
            });
        }

        // 3. Prepare Request & Bind Parameters
        const request = pool.request();
        const finalParams = new Map();

        // Defaults from DB
        let defaultParams = [];
        try {
            if (typeof report.params === 'string') defaultParams = JSON.parse(report.params);
            else if (Array.isArray(report.params)) defaultParams = report.params;
        } catch (e) { }

        if (Array.isArray(defaultParams)) {
            defaultParams.forEach(p => {
                if (p.name && p.default) finalParams.set(p.name, p.default);
            });
        }

        // Inputs from Request
        const incoming = { ...req.query, ...req.body };
        const inputParams = incoming.parameters || incoming;

        if (inputParams && typeof inputParams === 'object') {
            for (let [key, val] of Object.entries(inputParams)) {
                // Strip @ if present
                const cleanKey = key.replace(/^@/, '');
                finalParams.set(cleanKey, val);
            }
        }

        for (const [key, value] of finalParams) {
            request.input(key, value);
        }

        // 4. Execute
        let result;
        if (!sqlText.match(/\s/) && !sqlText.match(/^(SELECT|EXEC|WITH|DECLARE)/i)) {
            result = await request.execute(sqlText);
        } else {
            result = await request.query(sqlText);
        }

        res.json({
            success: true,
            data: result.recordset,
            rows: result.recordset
        });

    } catch (err) {
        logger.error({ err }, `❌ Report Execution Failed: ${err.message}`);
        res.status(500).json({
            success: false,
            error: err.message
        });
    }
});

export default router;
