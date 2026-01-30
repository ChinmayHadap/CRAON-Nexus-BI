import express from 'express';
import { getPool } from '../db/mssql_client.mjs';
import { logger } from '../logger.mjs';

const router = express.Router();

/**
 * GET /api/datasources
 * Returns list of available data sources from the nexus.DataSources table
 */
router.get('/datasources', async (req, res) => {
    try {
        const pool = await getPool();
        const result = await pool.request().query(`
      SELECT 
        SourceId,
        DisplayName,
        Engine,
        IsEnabled
      FROM nexus.DataSources
      WHERE IsEnabled = 1
      ORDER BY DisplayName
    `);

        res.json({
            success: true,
            data: result.recordset || []
        });
    } catch (error) {
        logger.error({ error: error.message }, 'Failed to fetch data sources');
        res.status(500).json({
            success: false,
            error: 'Failed to fetch data sources'
        });
    }
});


// Get list of all accessible databases
router.get('/databases', async (req, res) => {
    try {
        const pool = await getPool();
        const request = pool.request();

        // Query to get user databases, excluding system ones
        const result = await request.query(`
            SELECT name 
            FROM sys.databases 
            WHERE name NOT IN ('master', 'tempdb', 'model', 'msdb')
            AND state = 0 -- ONLINE
            ORDER BY name
        `);

        res.json({
            success: true,
            data: result.recordset.map(row => row.name)
        });
    } catch (error) {
        logger.error({ error }, 'Failed to fetch databases');
        res.status(500).json({
            success: false,
            error: 'Failed to fetch databases'
        });
    }
});

export default router;
