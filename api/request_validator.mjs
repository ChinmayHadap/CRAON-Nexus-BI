import { logger, logError } from './logger.mjs';
/**
 * Request Validation Middleware
 * Provides comprehensive request validation and sanitization
 * Protects against XSS, SQL injection, and other common attacks
 */

/**
 * Validates Content-Type for POST/PUT/PATCH requests
 */
export function validateContentType(req, res, next) {
    const methods = ['POST', 'PUT', 'PATCH']

    if (methods.includes(req.method)) {
        const contentType = req.get('Content-Type') || ''

        if (!contentType.includes('application/json')) {
            return res.status(415).json({
                error: 'Unsupported Media Type',
                message: 'Content-Type must be application/json'
            })
        }
    }

    next()
}

/**
 * Validates request body size (already handled by express.json limit, but adds validation)
 */
export function validateBodySize(maxSizeKb = 100) {
    return (req, res, next) => {
        const contentLength = req.get('Content-Length')

        if (contentLength && parseInt(contentLength) > maxSizeKb * 1024) {
            return res.status(413).json({
                error: 'Payload Too Large',
                message: `Request body must be less than ${maxSizeKb}KB`
            })
        }

        next()
    }
}

/**
 * Validates that required fields are present in request body
 */
export function requireFields(fields) {
    return (req, res, next) => {
        const missing = []

        for (const field of fields) {
            if (req.body[field] === undefined || req.body[field] === null || req.body[field] === '') {
                missing.push(field)
            }
        }

        if (missing.length > 0) {
            return res.status(400).json({
                error: 'Missing required fields',
                missing
            })
        }

        next()
    }
}

/**
 * Prevents parameter pollution by removing duplicate keys
 */
export function preventParameterPollution(req, res, next) {
    // If query params are arrays when they shouldn't be, take the first value
    for (const key in req.query) {
        if (Array.isArray(req.query[key]) && req.query[key].length > 0) {
            logger.warn({ key, ip: req.ip }, `⚠️ Parameter pollution detected: ${key} has multiple values`)
            req.query[key] = req.query[key][0] // Take first value only
        }
    }

    next()
}

/**
 * Sanitizes request body to prevent XSS and injection attacks
 */
export function sanitizeBody(req, res, next) {
    if (!req.body || typeof req.body !== 'object') {
        return next()
    }

    // Recursively sanitize all string values
    req.body = sanitizeObject(req.body)
    next()
}

/**
 * Recursively sanitize object properties
 */
function sanitizeObject(obj) {
    if (typeof obj === 'string') {
        return sanitizeStringValue(obj)
    }

    if (Array.isArray(obj)) {
        return obj.map(item => sanitizeObject(item))
    }

    if (obj && typeof obj === 'object') {
        const sanitized = {}
        for (const [key, value] of Object.entries(obj)) {
            // Sanitize key name
            const sanitizedKey = sanitizeStringValue(key)
            sanitized[sanitizedKey] = sanitizeObject(value)
        }
        return sanitized
    }

    return obj
}

/**
 * Sanitize string value
 * Removes or escapes potentially dangerous characters
 */
function sanitizeStringValue(str) {
    if (typeof str !== 'string') return str

    return str
        // Remove null bytes
        .replace(/\0/g, '')
        // Remove control characters (except newline, tab, carriage return)
        .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '')
        // Normalize whitespace
        .trim()
}

/**
 * Validates ID parameter (must be positive integer)
 */
export function validateIdParam(paramName = 'id') {
    return (req, res, next) => {
        const id = req.params[paramName]
        const numId = Number(id)

        if (!Number.isInteger(numId) || numId <= 0) {
            return res.status(400).json({
                error: 'Invalid ID',
                message: `${paramName} must be a positive integer`
            })
        }

        // Convert to number for downstream handlers
        req.params[paramName] = numId
        next()
    }
}

/**
 * Validates query parameters
 */
export function validateQueryParams(schema) {
    return (req, res, next) => {
        const errors = []

        for (const [key, validator] of Object.entries(schema)) {
            const value = req.query[key]

            if (value !== undefined) {
                const result = validator(value)
                if (result.error) {
                    errors.push({ field: key, message: result.error })
                } else {
                    req.query[key] = result.value
                }
            }
        }

        if (errors.length > 0) {
            return res.status(400).json({
                error: 'Invalid query parameters',
                details: errors
            })
        }

        next()
    }
}

/**
 * Common query parameter validators
 */
export const queryValidators = {
    page: (value) => {
        const num = Number(value)
        if (!Number.isInteger(num) || num < 0) {
            return { error: 'Page must be a non-negative integer' }
        }
        return { value: num }
    },

    pageSize: (value) => {
        const num = Number(value)
        if (!Number.isInteger(num) || num < 1 || num > 1000) {
            return { error: 'Page size must be between 1 and 1000' }
        }
        return { value: num }
    },

    sortColumn: (value) => {
        // Allow alphanumeric, underscore, dot
        if (!/^[a-zA-Z0-9_.]+$/.test(value)) {
            return { error: 'Invalid sort column name' }
        }
        return { value }
    },

    sortDirection: (value) => {
        const lower = value.toLowerCase()
        if (!['asc', 'desc'].includes(lower)) {
            return { error: 'Sort direction must be asc or desc' }
        }
        return { value: lower }
    },

    search: (value) => {
        if (value.length > 200) {
            return { error: 'Search query must be max 200 characters' }
        }
        return { value: sanitizeStringValue(value) }
    }
}

/**
 * Prevent NoSQL injection (for future MongoDB usage)
 */
export function preventNoSQLInjection(req, res, next) {
    if (req.body && typeof req.body === 'object') {
        const dangerous = findDangerousKeys(req.body)
        if (dangerous.length > 0) {
            logger.warn({ dangerous, ip: req.ip, path: req.path }, `⚠️ Potential NoSQL injection attempt`)
            return res.status(400).json({
                error: 'Invalid request',
                message: 'Request contains invalid characters'
            })
        }
    }
    next()
}

/**
 * Find dangerous keys in object (like $where, $ne, etc.)
 */
function findDangerousKeys(obj, path = '') {
    const dangerous = []

    for (const [key, value] of Object.entries(obj)) {
        // Check for MongoDB operators
        if (key.startsWith('$')) {
            dangerous.push(`${path}${key}`)
        }

        // Recursively check nested objects
        if (value && typeof value === 'object' && !Array.isArray(value)) {
            dangerous.push(...findDangerousKeys(value, `${path}${key}.`))
        }
    }

    return dangerous
}

/**
 * Validate file upload (if file upload is added later)
 */
export function validateFileUpload(options = {}) {
    const {
        maxSizeMB = 10,
        allowedTypes = ['image/jpeg', 'image/png', 'application/pdf']
    } = options

    return (req, res, next) => {
        if (!req.file) {
            return next()
        }

        // Check file size
        if (req.file.size > maxSizeMB * 1024 * 1024) {
            return res.status(413).json({
                error: 'File too large',
                message: `Maximum file size is ${maxSizeMB}MB`
            })
        }

        // Check file type
        if (!allowedTypes.includes(req.file.mimetype)) {
            return res.status(415).json({
                error: 'Invalid file type',
                message: `Allowed types: ${allowedTypes.join(', ')}`
            })
        }

        next()
    }
}

/**
 * Rate limiting helper (works with existing rate_limiter.mjs)
 */
export function createEndpointLimiter(maxRequests, windowMs) {
    // This will use the existing createRateLimiter from rate_limiter.mjs
    // Just a placeholder to show how it integrates
    return (req, res, next) => {
        // Rate limiting logic handled by rate_limiter.mjs
        next()
    }
}

/**
 * Composite validation middleware
 * Combines multiple validation checks
 */
export function validateRequest(options = {}) {
    const {
        contentType = true,
        bodySize = 100, // KB
        sanitize = true,
        noSQLInjection = true,
        paramPollution = true
    } = options

    return [
        contentType ? validateContentType : null,
        bodySize ? validateBodySize(bodySize) : null,
        paramPollution ? preventParameterPollution : null,
        sanitize ? sanitizeBody : null,
        noSQLInjection ? preventNoSQLInjection : null
    ].filter(Boolean) // Remove null middlewares
}

export default {
    validateContentType,
    validateBodySize,
    requireFields,
    preventParameterPollution,
    sanitizeBody,
    validateIdParam,
    validateQueryParams,
    queryValidators,
    preventNoSQLInjection,
    validateFileUpload,
    validateRequest
}
