/**
 * Structured Logger using Pino
 * Provides consistent, structured logging across the application
 * with automatic correlation IDs, log levels, and production-ready formatting
 */

import pino from 'pino';

// Determine if running in development
const isDevelopment = process.env.NODE_ENV !== 'production';

// Create Pino logger with configuration
const logger = pino({
    // Log level from environment or default to 'info'
    level: process.env.LOG_LEVEL || 'info',

    // Pretty print in development, JSON in production
    transport: isDevelopment ? {
        target: 'pino-pretty',
        options: {
            colorize: true,
            translateTime: 'HH:MM:ss Z',
            ignore: 'pid,hostname',
            singleLine: false,
            messageFormat: '{requestId} {msg}'
        }
    } : undefined,

    // Base properties included in all logs
    base: {
        env: process.env.NODE_ENV || 'development',
        service: 'craon-nexus-api'
    },

    // Timestamp format
    timestamp: () => `,"time":"${new Date().toISOString()}"`,

    // Serializers for complex objects
    serializers: {
        req: (req) => ({
            id: req.id,
            method: req.method,
            url: req.url,
            path: req.path,
            query: req.query,
            params: req.params,
            // Don't log sensitive headers
            headers: {
                'user-agent': req.headers['user-agent'],
                'content-type': req.headers['content-type']
            },
            remoteAddress: req.ip || req.connection?.remoteAddress
        }),
        res: (res) => ({
            statusCode: res.statusCode,
            headers: {
                'content-type': res.getHeader('content-type'),
                'content-length': res.getHeader('content-length')
            }
        }),
        err: (err) => ({
            type: err.constructor.name,
            message: err.message,
            stack: isDevelopment ? err.stack : undefined,
            code: err.code,
            statusCode: err.statusCode,
            query: err.query, // For SQL errors
            executionTime: err.executionTime // For query errors
        })
    }
});

/**
 * Create a child logger with additional context
 * @param {Object} bindings - Additional context to include in all logs
 * @returns {Object} Child logger instance
 */
export function createChildLogger(bindings) {
    return logger.child(bindings);
}

/**
 * Log an HTTP request
 * @param {Object} req - Express request object
 * @param {string} message - Log message
 * @param {Object} extra - Additional context
 */
export function logRequest(req, message = 'Incoming request', extra = {}) {
    logger.info({
        req,
        requestId: req.requestId,
        ...extra
    }, message);
}

/**
 * Log an HTTP response
 * @param {Object} req - Express request object
 * @param {Object} res - Express response object
 * @param {number} duration - Request duration in ms
 * @param {Object} extra - Additional context
 */
export function logResponse(req, res, duration, extra = {}) {
    const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';

    logger[level]({
        req,
        res,
        requestId: req.requestId,
        duration,
        ...extra
    }, `Request completed - ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);
}

/**
 * Log database query execution
 * @param {string} queryType - Type of query (SELECT, INSERT, EXEC, etc.)
 * @param {number} duration - Execution time in ms
 * @param {number} rowCount - Number of rows affected/returned
 * @param {Object} extra - Additional context
 */
export function logQuery(queryType, duration, rowCount, extra = {}) {
    const level = duration > 10000 ? 'error' : duration > 5000 ? 'warn' : 'debug';

    logger[level]({
        queryType,
        duration,
        rowCount,
        ...extra
    }, `Query executed: ${queryType} (${duration}ms, ${rowCount} rows)`);
}

/**
 * Log an error with full context
 * @param {Error} error - Error object
 * @param {Object} context - Additional context (req, user, etc.)
 * @param {string} message - Custom error message
 */
export function logError(error, context = {}, message = 'Error occurred') {
    logger.error({
        err: error,
        ...context
    }, message);
}

/**
 * Log security events (authentication failures, unauthorized access, etc.)
 * @param {string} event - Security event type
 * @param {Object} details - Event details
 */
export function logSecurity(event, details = {}) {
    logger.warn({
        securityEvent: event,
        ...details
    }, `Security event: ${event}`);
}

/**
 * Log performance metrics
 * @param {string} metric - Metric name
 * @param {number} value - Metric value
 * @param {Object} context - Additional context
 */
export function logMetric(metric, value, context = {}) {
    logger.info({
        metric,
        value,
        ...context
    }, `Metric: ${metric} = ${value}`);
}

// Export logger as both named and in default export
export { logger };

// Export default logger and convenience methods
export default {
    // Pino logger instance
    logger,

    // Log levels
    trace: (...args) => logger.trace(...args),
    debug: (...args) => logger.debug(...args),
    info: (...args) => logger.info(...args),
    warn: (...args) => logger.warn(...args),
    error: (...args) => logger.error(...args),
    fatal: (...args) => logger.fatal(...args),

    // Specialized logging functions
    logRequest,
    logResponse,
    logQuery,
    logError,
    logSecurity,
    logMetric,

    // Child logger
    createChildLogger
};
