/**
 * Enhanced Error Handler with Error Codes
 * Provides standardized error responses with error codes,
 * detailed logging, and production-safe error messages
 */

import { logError, logSecurity, logger } from './logger.mjs';
import { v4 as uuidv4 } from 'uuid';

// Error Codes Registry
export const ERROR_CODES = {
    // Generic errors (1000-1099)
    INTERNAL_ERROR: { code: 'ERR_1000', status: 500, message: 'Internal server error' },
    NOT_FOUND: { code: 'ERR_1001', status: 404, message: 'Resource not found' },
    BAD_REQUEST: { code: 'ERR_1002', status: 400, message: 'Bad request' },
    METHOD_NOT_ALLOWED: { code: 'ERR_1003', status: 405, message: 'Method not allowed' },

    // Authentication & Authorization errors (1100-1199)
    UNAUTHORIZED: { code: 'ERR_1100', status: 401, message: 'Authentication required' },
    FORBIDDEN: { code: 'ERR_1101', status: 403, message: 'Access forbidden' },
    INVALID_TOKEN: { code: 'ERR_1102', status: 401, message: 'Invalid or expired token' },
    INVALID_CREDENTIALS: { code: 'ERR_1103', status: 401, message: 'Invalid credentials' },
    ACCOUNT_LOCKED: { code: 'ERR_1104', status: 403, message: 'Account locked due to too many failed attempts' },
    WEAK_PASSWORD: { code: 'ERR_1105', status: 400, message: 'Password does not meet requirements' },

    // Validation errors (1200-1299)
    VALIDATION_ERROR: { code: 'ERR_1200', status: 400, message: 'Validation failed' },
    MISSING_REQUIRED_FIELD: { code: 'ERR_1201', status: 400, message: 'Required field missing' },
    INVALID_FORMAT: { code: 'ERR_1202', status: 400, message: 'Invalid format' },
    INVALID_PARAMETER: { code: 'ERR_1203', status: 400, message: 'Invalid parameter value' },
    DUPLICATE_ENTRY: { code: 'ERR_1204', status: 409, message: 'Duplicate entry' },

    // Database errors (1300-1399)
    DATABASE_ERROR: { code: 'ERR_1300', status: 500, message: 'Database operation failed' },
    DATABASE_CONNECTION_ERROR: { code: 'ERR_1301', status: 503, message: 'Database connection failed' },
    QUERY_TIMEOUT: { code: 'ERR_1302', status: 504, message: 'Query timeout exceeded' },
    CONSTRAINT_VIOLATION: { code: 'ERR_1303', status: 409, message: 'Database constraint violation' },

    // Business logic errors (1400-1499)
    RESOURCE_NOT_FOUND: { code: 'ERR_1400', status: 404, message: 'Resource not found' },
    RESOURCE_ALREADY_EXISTS: { code: 'ERR_1401', status: 409, message: 'Resource already exists' },
    OPERATION_NOT_ALLOWED: { code: 'ERR_1402', status: 403, message: 'Operation not allowed' },
    INVALID_STATE: { code: 'ERR_1403', status: 400, message: 'Invalid resource state' },

    // Rate limiting errors (1500-1599)
    RATE_LIMIT_EXCEEDED: { code: 'ERR_1500', status: 429, message: 'Rate limit exceeded' },
    TOO_MANY_REQUESTS: { code: 'ERR_1501', status: 429, message: 'Too many requests' },

    // File/Export errors (1600-1699)
    FILE_TOO_LARGE: { code: 'ERR_1600', status: 413, message: 'File too large' },
    INVALID_FILE_TYPE: { code: 'ERR_1601', status: 400, message: 'Invalid file type' },
    EXPORT_FAILED: { code: 'ERR_1602', status: 500, message: 'Export operation failed' },

    // External service errors (1700-1799)
    EXTERNAL_SERVICE_ERROR: { code: 'ERR_1700', status: 502, message: 'External service error' },
    SERVICE_UNAVAILABLE: { code: 'ERR_1701', status: 503, message: 'Service temporarily unavailable' }
};

/**
 * Enhanced Error Class with error codes
 */
export class AppError extends Error {
    constructor(errorCode, customMessage = null, details = null) {
        const errorDef = ERROR_CODES[errorCode] || ERROR_CODES.INTERNAL_ERROR;
        const message = customMessage || errorDef.message;

        super(message);

        this.name = 'AppError';
        this.code = errorDef.code;
        this.statusCode = errorDef.status;
        this.details = details;
        this.isOperational = true; // Distinguishes operational errors from programmer errors

        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Generate correlation ID for request tracking
 */
function generateCorrelationId() {
    return uuidv4();
}

/**
 * Middleware to attach correlation ID to each request
 */
export function correlationIdMiddleware(req, res, next) {
    // Use existing request ID or generate new correlation ID
    req.correlationId = req.requestId || req.headers['x-correlation-id'] || generateCorrelationId();
    req.requestId = req.correlationId; // Backward compatibility

    // Add correlation ID to response headers
    res.setHeader('X-Correlation-Id', req.correlationId);
    res.setHeader('X-Request-Id', req.correlationId);

    next();
}

/**
 * Request/Response logging middleware
 */
export function requestLoggingMiddleware(req, res, next) {
    const startTime = Date.now();

    // Log incoming request
    logger.info({
        correlationId: req.correlationId,
        method: req.method,
        path: req.path,
        query: req.query,
        ip: req.ip,
        userAgent: req.get('user-agent')
    }, `→ ${req.method} ${req.path}`);

    // Capture response
    const originalSend = res.send;
    res.send = function (data) {
        res.send = originalSend; // Restore original
        const duration = Date.now() - startTime;

        // Log response
        const level = res.statusCode >= 500 ? 'error' : res.statusCode >= 400 ? 'warn' : 'info';
        logger[level]({
            correlationId: req.correlationId,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            duration
        }, `← ${req.method} ${req.path} ${res.statusCode} (${duration}ms)`);

        return originalSend.call(this, data);
    };

    next();
}

/**
 * Enhanced error handler middleware
 */
export function enhancedErrorHandler(err, req, res, next) {
    const correlationId = req.correlationId || 'unknown';

    // Determine if error is operational or programmer error
    const isOperational = err.isOperational || false;

    // Extract error details
    const statusCode = err.statusCode || err.status || 500;
    const errorCode = err.code || ERROR_CODES.INTERNAL_ERROR.code;
    const errorMessage = err.message || 'Internal Server Error';

    // Build error context for logging
    const errorContext = {
        correlationId,
        errorCode,
        statusCode,
        path: req.path,
        method: req.method,
        query: req.query,
        params: req.params,
        ip: req.ip,
        userAgent: req.get('user-agent'),
        userId: req.user?.id,
        isOperational
    };

    // Log error with appropriate level
    if (statusCode >= 500) {
        // Server errors - log with full stack
        logError(err, errorContext, `Server error: ${errorMessage}`);
    } else if (statusCode >= 400 && statusCode < 500) {
        // Client errors - log as warning
        logger.warn(errorContext, `Client error: ${errorMessage}`);
    }

    // Build client-facing error response
    const errorResponse = {
        error: {
            code: errorCode,
            message: errorMessage,
            correlationId,
            timestamp: new Date().toISOString()
        }
    };

    // Add validation details if present
    if (err.details) {
        errorResponse.error.details = err.details;
    }

    // Include stack trace in development only
    if (process.env.NODE_ENV !== 'production' && err.stack) {
        errorResponse.error.stack = err.stack.split('\n').slice(0, 10);
    }

    // Log security events for authentication/authorization errors
    if (statusCode === 401 || statusCode === 403) {
        logSecurity(errorCode, {
            correlationId,
            path: req.path,
            method: req.method,
            ip: req.ip
        });
    }

    res.status(statusCode).json(errorResponse);
}

/**
 * 404 Not Found handler
 */
export function notFoundHandler(req, res, next) {
    const err = new AppError('NOT_FOUND', `Route ${req.method} ${req.path} not found`);
    next(err);
}

/**
 * Async handler wrapper to catch errors in async routes
 */
export function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

/**
 * Process uncaught exceptions and unhandled rejections
 */
export function setupProcessErrorHandlers() {
    process.on('uncaughtException', (err) => {
        logger.fatal({ err }, 'Uncaught Exception - Server will shut down');
        // Give logger time to write
        setTimeout(() => process.exit(1), 1000);
    });

    process.on('unhandledRejection', (reason, promise) => {
        logger.error({ reason, promise }, 'Unhandled Promise Rejection');
    });

    process.on('SIGTERM', () => {
        logger.info('SIGTERM received, shutting down gracefully');
        // Perform graceful shutdown
        process.exit(0);
    });

    process.on('SIGINT', () => {
        logger.info('SIGINT received, shutting down gracefully');
        process.exit(0);
    });
}

export default {
    AppError,
    ERROR_CODES,
    correlationIdMiddleware,
    requestLoggingMiddleware,
    enhancedErrorHandler,
    notFoundHandler,
    asyncHandler,
    setupProcessErrorHandlers
};
