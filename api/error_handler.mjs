/**
 * Centralized Error Handler Middleware
 * Provides consistent error responses and logging
 */

// Simple request ID generator
let requestCounter = 0;
function generateRequestId() {
    return `req_${Date.now()}_${++requestCounter}`;
}

/**
 * Attach request ID to each request
 */
export function requestIdMiddleware(req, res, next) {
    req.requestId = generateRequestId();
    res.setHeader('X-Request-Id', req.requestId);
    next();
}

/**
 * Central error handler - use as last middleware
 */
export function errorHandler(err, req, res, next) {
    const requestId = req.requestId || 'unknown';

    // Log the error with request ID
    console.error(`[${requestId}] Error:`, {
        message: err.message,
        stack: err.stack,
        path: req.path,
        method: req.method,
        timestamp: new Date().toISOString()
    });

    // Determine status code
    const statusCode = err.statusCode || err.status || 500;

    // Build error response
    const errorResponse = {
        error: err.message || 'Internal Server Error',
        requestId,
        timestamp: new Date().toISOString()
    };

    // Add details for validation errors
    if (err.details) {
        errorResponse.details = err.details;
    }

    // Only include stack in development
    if (process.env.NODE_ENV !== 'production' && err.stack) {
        errorResponse.stack = err.stack.split('\n').slice(0, 5);
    }

    res.status(statusCode).json(errorResponse);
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
 * Custom error class with status code
 */
export class AppError extends Error {
    constructor(message, statusCode = 500, details = null) {
        super(message);
        this.statusCode = statusCode;
        this.details = details;
        Error.captureStackTrace(this, this.constructor);
    }
}

/**
 * Not found handler
 */
export function notFoundHandler(req, res, next) {
    const err = new AppError(`Route ${req.method} ${req.path} not found`, 404);
    next(err);
}
