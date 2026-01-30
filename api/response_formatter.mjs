/**
 * API Response Formatter
 * Provides standardized response format for all API endpoints
 *
 * Standard Response Format:
 * {
 *   success: true/false,
 *   data: <payload>,          // Only for successful responses
 *   message: <string>,        // Optional success message
 *   error: <error object>,    // Only for error responses
 *   meta: {                   // Optional metadata
 *     pagination: {...},
 *     timestamp: <ISO string>,
 *     correlationId: <uuid>
 *   }
 * }
 */

import { logger } from './logger.mjs';

/**
 * Send a successful response
 * @param {Response} res - Express response object
 * @param {*} data - Response data payload
 * @param {Object} options - Optional metadata (message, meta, statusCode)
 */
export function sendSuccess(res, data = null, options = {}) {
    const {
        message = null,
        meta = {},
        statusCode = 200
    } = options;

    const response = {
        success: true
    };

    // Only include data if provided (avoid { success: true, data: null })
    if (data !== null && data !== undefined) {
        response.data = data;
    }

    // Include optional message
    if (message) {
        response.message = message;
    }

    // Include metadata if provided
    if (Object.keys(meta).length > 0) {
        response.meta = {
            timestamp: new Date().toISOString(),
            ...meta
        };

        // Add correlation ID from request if available
        if (res.req && res.req.correlationId) {
            response.meta.correlationId = res.req.correlationId;
        }
    }

    res.status(statusCode).json(response);
}

/**
 * Send a paginated response
 * @param {Response} res - Express response object
 * @param {Array} data - Array of items
 * @param {Object} pagination - Pagination metadata
 */
export function sendPaginated(res, data, pagination) {
    const { page, pageSize, totalCount, totalPages, hasMore } = pagination;

    sendSuccess(res, data, {
        meta: {
            pagination: {
                page,
                pageSize,
                totalCount,
                totalPages,
                hasMore
            }
        }
    });
}

/**
 * Send a created (201) response
 * @param {Response} res - Express response object
 * @param {*} data - Created resource data
 * @param {String} message - Success message
 */
export function sendCreated(res, data, message = 'Resource created successfully') {
    sendSuccess(res, data, { message, statusCode: 201 });
}

/**
 * Send a no content (204) response
 * @param {Response} res - Express response object
 */
export function sendNoContent(res) {
    res.status(204).send();
}

/**
 * Send an error response (used by error handler middleware)
 * This is called by enhanced_error_handler.mjs, not directly by routes
 *
 * @param {Response} res - Express response object
 * @param {Object} error - Error object with code, message, statusCode
 * @param {String} correlationId - Request correlation ID
 */
export function sendError(res, error, correlationId = null) {
    const {
        code = 'ERR_1000',
        message = 'An error occurred',
        statusCode = 500,
        details = null
    } = error;

    const response = {
        success: false,
        error: {
            code,
            message,
            timestamp: new Date().toISOString()
        }
    };

    // Include correlation ID if available
    if (correlationId) {
        response.error.correlationId = correlationId;
    }

    // Include additional details if provided (development mode)
    if (details && process.env.NODE_ENV === 'development') {
        response.error.details = details;
    }

    // Include stack trace in development mode
    if (error.stack && process.env.NODE_ENV === 'development') {
        response.error.stack = error.stack.split('\n').map(line => line.trim());
    }

    res.status(statusCode).json(response);
}

/**
 * Backward compatible wrapper
 * Detects if client expects old format based on request headers
 * Returns raw data for old clients, wrapped format for new clients
 *
 * @param {Response} res - Express response object
 * @param {*} data - Response data
 * @param {Object} options - Options (message, meta, etc.)
 */
export function sendBackwardCompatible(res, data, options = {}) {
    // Check for API version header or query parameter
    const apiVersion = res.req.headers['x-api-version'] || res.req.query.api_version;
    const useLegacyFormat = apiVersion === '1' || apiVersion === 'legacy';

    if (useLegacyFormat) {
        // Legacy format: return raw data
        logger.debug({ path: res.req.path }, 'Using legacy response format');
        return res.json(data);
    }

    // New format: return wrapped response
    sendSuccess(res, data, options);
}

/**
 * Helper to extract pagination params from request
 * @param {Request} req - Express request object
 * @param {Object} defaults - Default pagination values
 * @returns {Object} Pagination parameters
 */
export function getPaginationParams(req, defaults = {}) {
    const page = parseInt(req.query.page) || defaults.page || 0;
    const pageSize = parseInt(req.query.pageSize) || defaults.pageSize || 100;
    const maxPageSize = defaults.maxPageSize || 1000;

    return {
        page: Math.max(0, page),
        pageSize: Math.min(pageSize, maxPageSize),
        offset: page * pageSize,
        usePagination: req.query.page !== undefined || req.query.pageSize !== undefined
    };
}

/**
 * Helper to build pagination metadata
 * @param {Number} page - Current page number
 * @param {Number} pageSize - Items per page
 * @param {Number} totalCount - Total number of items
 * @returns {Object} Pagination metadata
 */
export function buildPaginationMeta(page, pageSize, totalCount) {
    const totalPages = Math.ceil(totalCount / pageSize);
    const hasMore = page < totalPages - 1;

    return {
        page,
        pageSize,
        totalCount,
        totalPages,
        hasMore,
        hasPrevious: page > 0
    };
}

/**
 * Middleware to add response helpers to res object
 * Usage: app.use(responseHelpers)
 */
export function responseHelpers(req, res, next) {
    res.sendSuccess = (data, options) => sendSuccess(res, data, options);
    res.sendPaginated = (data, pagination) => sendPaginated(res, data, pagination);
    res.sendCreated = (data, message) => sendCreated(res, data, message);
    res.sendNoContent = () => sendNoContent(res);
    res.sendError = (error, correlationId) => sendError(res, error, correlationId);
    res.sendBackwardCompatible = (data, options) => sendBackwardCompatible(res, data, options);
    next();
}

export default {
    sendSuccess,
    sendPaginated,
    sendCreated,
    sendNoContent,
    sendError,
    sendBackwardCompatible,
    getPaginationParams,
    buildPaginationMeta,
    responseHelpers
};
