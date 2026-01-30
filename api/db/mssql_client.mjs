import 'dotenv/config';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sql = require('mssql');
import { logger, logError } from '../logger.mjs';

// Configuration - ALL values must come from environment variables
// NO DEFAULTS for security-sensitive values
const config = {
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    server: process.env.DB_HOST,
    database: process.env.DB_NAME,
    options: {
        encrypt: process.env.DB_ENCRYPT === 'true',
        trustServerCertificate: process.env.DB_TRUST_SERVER_CERT === 'true',
        enableArithAbort: true,
        connectTimeout: parseInt(process.env.DB_CONNECT_TIMEOUT || '15000'),
        requestTimeout: parseInt(process.env.DB_REQUEST_TIMEOUT || '30000')
    },
    pool: {
        max: parseInt(process.env.DB_POOL_MAX || '10'),
        min: parseInt(process.env.DB_POOL_MIN || '2'),
        idleTimeoutMillis: parseInt(process.env.DB_POOL_IDLE_TIMEOUT || '30000'),
        acquireTimeoutMillis: parseInt(process.env.DB_POOL_ACQUIRE_TIMEOUT || '15000')
    }
};

// Global pool and connection state
let pool = null;
let isConnecting = false;
let lastConnectionAttempt = null;
let connectionRetries = 0;
const MAX_RETRIES = 3;
const RETRY_DELAY_BASE = 1000; // 1 second base delay

/**
 * Get or create database connection pool with retry logic
 * @returns {Promise<sql.ConnectionPool>}
 */
export const getPool = async () => {
    // Return existing pool if connected
    if (pool && pool.connected) {
        return pool;
    }

    // Prevent multiple simultaneous connection attempts
    if (isConnecting) {
        // Wait for ongoing connection attempt
        return new Promise((resolve, reject) => {
            const checkInterval = setInterval(async () => {
                if (!isConnecting) {
                    clearInterval(checkInterval);
                    if (pool && pool.connected) {
                        resolve(pool);
                    } else {
                        reject(new Error('Connection attempt failed'));
                    }
                }
            }, 100);

            // Timeout after 30 seconds
            setTimeout(() => {
                clearInterval(checkInterval);
                reject(new Error('Connection attempt timeout'));
            }, 30000);
        });
    }

    // Validate required configuration before attempting connection
    const requiredFields = ['user', 'password', 'server', 'database'];
    const missingFields = requiredFields.filter(field => !config[field]);

    if (missingFields.length > 0) {
        const error = new Error(
            `Missing required database configuration: ${missingFields.map(f => `DB_${f.toUpperCase()}`).join(', ')}. ` +
            `Please set these environment variables.`
        );
        logger.error({ missingFields }, '❌ Database Configuration Error');
        throw error;
    }

    isConnecting = true;

    try {
        pool = await connectWithRetry();
        isConnecting = false;
        connectionRetries = 0; // Reset retry counter on success
        return pool;
    } catch (err) {
        isConnecting = false;
        logError(err, { retries: MAX_RETRIES }, '❌ Failed to establish database connection after retries');
        throw err;
    }
};

/**
 * Connect to database with exponential backoff retry
 * @returns {Promise<sql.ConnectionPool>}
 */
async function connectWithRetry() {
    let lastError = null;

    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
        try {
            logger.info({ attempt, maxRetries: MAX_RETRIES }, `🔄 Database connection attempt ${attempt}/${MAX_RETRIES}...`);

            const newPool = new sql.ConnectionPool(config);

            // Set up error handler before connecting
            newPool.on('error', (err) => {
                logError(err, {}, '❌ SQL Pool Error');
                // Don't immediately null the pool - let reconnection logic handle it
                if (pool === newPool) {
                    pool = null;
                }
            });

            await newPool.connect().catch(err => {
                logger.error({ err, code: err.code, originalError: err.originalError }, '❌ Detailed Connection Error');
                throw err;
            });

            logger.info({
                poolConfig: {
                    min: config.pool.min,
                    max: config.pool.max,
                    timeout: config.pool.acquireTimeoutMillis
                }
            }, '✅ Database connection pool established');

            lastConnectionAttempt = Date.now();
            return newPool;

        } catch (err) {
            lastError = err;
            logger.error({ attempt, message: err.message }, `❌ Connection attempt ${attempt} failed`);

            if (attempt < MAX_RETRIES) {
                // Exponential backoff: 1s, 2s, 4s
                const delay = RETRY_DELAY_BASE * Math.pow(2, attempt - 1);
                logger.info({ delay }, `   Retrying in ${delay}ms...`);
                await sleep(delay);
            }
        }
    }

    throw lastError || new Error('Failed to connect to database');
}

/**
 * Sleep utility for retry delays
 * @param {number} ms - Milliseconds to sleep
 */
function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Validate that pool connection is healthy
 * @returns {Promise<boolean>}
 */
export async function validateConnection() {
    try {
        if (!pool || !pool.connected) {
            return false;
        }

        // Test with a simple query
        const request = pool.request();
        await request.query('SELECT 1 AS test');
        return true;
    } catch (err) {
        logger.warn({ message: err.message }, '⚠️  Connection validation failed');
        pool = null; // Force reconnection on next request
        return false;
    }
}

/**
 * Close database connection pool gracefully
 * @returns {Promise<void>}
 */
export async function closePool() {
    if (pool) {
        try {
            await pool.close();
            logger.info('✅ Database connection pool closed');
        } catch (err) {
            logError(err, {}, '❌ Error closing pool');
        } finally {
            pool = null;
        }
    }
}

/**
 * Unified query function with automatic reconnection on failure
 * Returns standardized result format: { rows: [], original: {} }
 * @param {string} text - SQL query with @p1, @p2, etc. placeholders
 * @param {Array} params - Parameter values array
 * @returns {Promise<{rows: Array, original: Object}>}
 */
export const query = async (text, params = []) => {
    let attempts = 0;
    const MAX_QUERY_ATTEMPTS = 2;

    while (attempts < MAX_QUERY_ATTEMPTS) {
        try {
            const pool = await getPool();
            const request = pool.request();

            // Bind parameters using 1-based indexing (@p1, @p2, ...)
            params.forEach((val, idx) => {
                request.input(`p${idx + 1}`, val);
            });

            const result = await request.query(text);

            // Standardize return format
            return {
                rows: result.recordset || [],
                original: result
            };

        } catch (err) {
            attempts++;
            logger.error({ attempt: attempts, maxAttempts: MAX_QUERY_ATTEMPTS, message: err.message }, `❌ Query execution error (attempt ${attempts}/${MAX_QUERY_ATTEMPTS})`);

            // If connection error, reset pool and retry once
            if (isConnectionError(err) && attempts < MAX_QUERY_ATTEMPTS) {
                logger.info('🔄 Detected connection error, resetting pool and retrying...');
                pool = null; // Force reconnection
                await sleep(500); // Brief delay before retry
                continue;
            }

            // Re-throw error if not connection-related or out of retries
            throw err;
        }
    }
}

/**
 * Check if error is a connection-related error
 * @param {Error} err - Error object
 * @returns {boolean}
 */
function isConnectionError(err) {
    const connectionErrors = [
        'ECONNREFUSED',
        'ECONNRESET',
        'ETIMEDOUT',
        'ENOTFOUND',
        'ENETUNREACH',
        'Connection is closed',
        'Connection lost',
        'socket hang up'
    ];

    const message = err.message || '';
    return connectionErrors.some(errType =>
        message.includes(errType) || err.code === errType
    );
}

// Graceful shutdown handling
// NOTE: These are redundant with the handlers in enhanced_error_handler.mjs
// Keeping them for backward compatibility but they may not fire
process.on('SIGINT', async () => {
    logger.info('\n🛑 Received SIGINT, closing database connection...');
    await closePool();
    process.exit(0);
});

process.on('SIGTERM', async () => {
    logger.info('\n🛑 Received SIGTERM, closing database connection...');
    await closePool();
    process.exit(0);
});

export default {
    query,
    getPool,
    validateConnection,
    closePool,
    sql // Export sql for types if needed
};
