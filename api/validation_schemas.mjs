/**
 * Validation Schemas using Zod
 * Provides comprehensive input validation for all API endpoints
 *
 * Note: This file uses Zod syntax but can work without the package installed
 * Install Zod with: npm install zod
 */

// Manual validation functions (if Zod not installed)
// These will be replaced with Zod schemas once package is installed

/**
 * Email validation
 */
export function isValidEmail(email) {
    if (!email || typeof email !== 'string') return false
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email) && email.length <= 255
}

/**
 * Password validation (matches auth_routes.mjs requirements)
 */
export function isValidPassword(password) {
    if (!password || typeof password !== 'string') return false
    if (password.length < 8) return false
    if (!/[a-z]/.test(password)) return false
    if (!/[A-Z]/.test(password)) return false
    if (!/\d/.test(password)) return false
    if (!/[@$!%*?&#^()_+\-=\[\]{};':"\\|,.<>\/]/.test(password)) return false
    return true
}

/**
 * Role validation
 */
export function isValidRole(role) {
    const validRoles = ['Admin', 'Manager', 'Viewer']
    return validRoles.includes(role)
}

/**
 * Date validation (YYYY-MM-DD format)
 */
export function isValidDateString(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return true // Optional
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/
    if (!dateRegex.test(dateStr)) return false
    const date = new Date(dateStr)
    return !isNaN(date.getTime())
}

/**
 * Positive integer validation
 */
export function isPositiveInteger(value) {
    const num = Number(value)
    return Number.isInteger(num) && num > 0
}

/**
 * ID validation (positive integer)
 */
export function isValidId(id) {
    const num = Number(id)
    return Number.isInteger(num) && num > 0 && num <= 2147483647 // Max INT in SQL
}

/**
 * String length validation
 */
export function isValidStringLength(str, min, max) {
    if (typeof str !== 'string') return false
    return str.length >= min && str.length <= max
}

/**
 * Alphanumeric validation
 */
export function isAlphanumeric(str) {
    if (typeof str !== 'string') return false
    return /^[a-zA-Z0-9]+$/.test(str)
}

/**
 * Sanitize string (remove potentially dangerous characters)
 */
export function sanitizeString(str) {
    if (typeof str !== 'string') return ''
    // Remove control characters and normalize whitespace
    return str
        .replace(/[\x00-\x1F\x7F]/g, '') // Remove control chars
        .replace(/\s+/g, ' ') // Normalize whitespace
        .trim()
}

/**
 * Validate folder creation/update
 */
export function validateFolder(data) {
    const errors = []

    if (!data.name || typeof data.name !== 'string') {
        errors.push({ field: 'name', message: 'Folder name is required' })
    } else if (!isValidStringLength(data.name, 1, 255)) {
        errors.push({ field: 'name', message: 'Folder name must be 1-255 characters' })
    }

    if (data.parent_id !== null && data.parent_id !== undefined && !isValidId(data.parent_id)) {
        errors.push({ field: 'parent_id', message: 'Invalid parent folder ID' })
    }

    if (data.color_tag && !isValidStringLength(data.color_tag, 0, 50)) {
        errors.push({ field: 'color_tag', message: 'Color tag must be max 50 characters' })
    }

    if (data.description && !isValidStringLength(data.description, 0, 1000)) {
        errors.push({ field: 'description', message: 'Description must be max 1000 characters' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            name: sanitizeString(data.name),
            parent_id: data.parent_id || null,
            color_tag: data.color_tag ? sanitizeString(data.color_tag) : null,
            description: data.description ? sanitizeString(data.description) : null
        }
    }
}

/**
 * Validate report creation/update
 */
export function validateReport(data) {
    const errors = []

    if (!data.name || typeof data.name !== 'string') {
        errors.push({ field: 'name', message: 'Report name is required' })
    } else if (!isValidStringLength(data.name, 1, 255)) {
        errors.push({ field: 'name', message: 'Report name must be 1-255 characters' })
    }

    if (data.folder_id !== null && data.folder_id !== undefined && !isValidId(data.folder_id)) {
        errors.push({ field: 'folder_id', message: 'Invalid folder ID' })
    }

    if (data.dataset_id !== null && data.dataset_id !== undefined && !isValidId(data.dataset_id)) {
        errors.push({ field: 'dataset_id', message: 'Invalid dataset ID' })
    }

    if (data.description && !isValidStringLength(data.description, 0, 2000)) {
        errors.push({ field: 'description', message: 'Description must be max 2000 characters' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            name: sanitizeString(data.name),
            description: data.description ? sanitizeString(data.description) : null,
            folder_id: data.folder_id || null,
            dataset_id: data.dataset_id || null,
            dataset_slug: data.dataset_slug ? sanitizeString(data.dataset_slug) : null
        }
    }
}

/**
 * Validate dashboard creation/update
 */
export function validateDashboard(data) {
    const errors = []

    if (!data.name || typeof data.name !== 'string') {
        errors.push({ field: 'name', message: 'Dashboard name is required' })
    } else if (!isValidStringLength(data.name, 1, 255)) {
        errors.push({ field: 'name', message: 'Dashboard name must be 1-255 characters' })
    }

    if (data.description && !isValidStringLength(data.description, 0, 2000)) {
        errors.push({ field: 'description', message: 'Description must be max 2000 characters' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            name: sanitizeString(data.name),
            description: data.description ? sanitizeString(data.description) : null
        }
    }
}

/**
 * Validate dataset creation/update
 */
export function validateDataset(data) {
    const errors = []

    if (!data.name || typeof data.name !== 'string') {
        errors.push({ field: 'name', message: 'Dataset name is required' })
    } else if (!isValidStringLength(data.name, 1, 255)) {
        errors.push({ field: 'name', message: 'Dataset name must be 1-255 characters' })
    }

    if (!data.title || typeof data.title !== 'string') {
        errors.push({ field: 'title', message: 'Dataset title is required' })
    } else if (!isValidStringLength(data.title, 1, 255)) {
        errors.push({ field: 'title', message: 'Dataset title must be 1-255 characters' })
    }

    if (!data.type || !['sql', 'api', 'file'].includes(data.type)) {
        errors.push({ field: 'type', message: 'Dataset type must be sql, api, or file' })
    }

    if (data.type === 'sql' && !data.sql_text) {
        errors.push({ field: 'sql_text', message: 'SQL text is required for SQL datasets' })
    }

    if (data.sql_text && data.sql_text.length > 10000) {
        errors.push({ field: 'sql_text', message: 'SQL text must be max 10000 characters' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            name: sanitizeString(data.name),
            title: sanitizeString(data.title),
            type: data.type,
            sql_text: data.sql_text || null,
            connection_string: data.connection_string || null,
            config: data.config || {}
        }
    }
}

/**
 * Validate user registration/update
 */
export function validateUser(data) {
    const errors = []

    if (!data.email || !isValidEmail(data.email)) {
        errors.push({ field: 'email', message: 'Valid email is required' })
    }

    if (data.password && !isValidPassword(data.password)) {
        errors.push({
            field: 'password',
            message: 'Password must be at least 8 characters with uppercase, lowercase, number, and special character'
        })
    }

    if (data.role && !isValidRole(data.role)) {
        errors.push({ field: 'role', message: 'Role must be Admin, Manager, or Viewer' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            email: data.email ? data.email.toLowerCase().trim() : null,
            role: data.role || 'Viewer'
        }
    }
}

/**
 * Validate pagination parameters
 */
export function validatePagination(data) {
    const errors = []

    const page = Number(data.page)
    const pageSize = Number(data.pageSize)

    if (!Number.isInteger(page) || page < 0) {
        errors.push({ field: 'page', message: 'Page must be a non-negative integer' })
    }

    if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 1000) {
        errors.push({ field: 'pageSize', message: 'Page size must be between 1 and 1000' })
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            page: Math.max(0, page),
            pageSize: Math.min(1000, Math.max(1, pageSize))
        }
    }
}

/**
 * Validate JSON object
 */
export function isValidJSON(str) {
    if (typeof str !== 'string') return false
    try {
        JSON.parse(str)
        return true
    } catch {
        return false
    }
}

/**
 * Validate scheduled report configuration
 */
export function validateScheduledReport(data) {
    const errors = []

    if (!data.report_id || !isValidId(data.report_id)) {
        errors.push({ field: 'report_id', message: 'Valid report ID is required' })
    }

    if (!data.schedule_expression || typeof data.schedule_expression !== 'string') {
        errors.push({ field: 'schedule_expression', message: 'Schedule expression is required' })
    }

    if (data.recipients) {
        if (!Array.isArray(data.recipients)) {
            errors.push({ field: 'recipients', message: 'Recipients must be an array' })
        } else {
            const invalidEmails = data.recipients.filter(email => !isValidEmail(email))
            if (invalidEmails.length > 0) {
                errors.push({ field: 'recipients', message: `Invalid email addresses: ${invalidEmails.join(', ')}` })
            }
        }
    }

    return {
        valid: errors.length === 0,
        errors,
        sanitized: {
            report_id: data.report_id,
            schedule_expression: sanitizeString(data.schedule_expression),
            recipients: data.recipients || [],
            params: data.params || {}
        }
    }
}

/**
 * Generic validation middleware factory
 */
export function createValidationMiddleware(validateFn) {
    return (req, res, next) => {
        const result = validateFn(req.body)

        if (!result.valid) {
            return res.status(400).json({
                error: 'Validation failed',
                details: result.errors
            })
        }

        // Attach sanitized data to request
        req.validatedData = result.sanitized
        next()
    }
}

/**
 * Validate report parameters middleware
 * Use this for POST /api/reports/:proc/run and /export endpoints
 */
export function validateReportParams(req, res, next) {
    const { FromDate, ToDate, GSTIN, BranchCode } = req.body || {}
    const errors = []

    // Validate FromDate
    if (FromDate && !isValidDateString(FromDate)) {
        errors.push({ field: 'FromDate', message: 'Invalid date format. Use YYYY-MM-DD' })
    }

    // Validate ToDate
    if (ToDate && !isValidDateString(ToDate)) {
        errors.push({ field: 'ToDate', message: 'Invalid date format. Use YYYY-MM-DD' })
    }

    // Date range check
    if (FromDate && ToDate && new Date(FromDate) > new Date(ToDate)) {
        errors.push({ field: 'ToDate', message: 'ToDate must be after FromDate' })
    }

    // Validate GSTIN format (if provided) - 15 character alphanumeric
    const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
    if (GSTIN && !GSTIN_REGEX.test(GSTIN.toUpperCase())) {
        errors.push({ field: 'GSTIN', message: 'Invalid GSTIN format. Expected 15-character alphanumeric' })
    }

    // Validate BranchCode (if provided) - alphanumeric, 2-20 chars
    const BRANCH_REGEX = /^[A-Za-z0-9_-]{2,20}$/
    if (BranchCode && !BRANCH_REGEX.test(BranchCode)) {
        errors.push({ field: 'BranchCode', message: 'Invalid branch code format' })
    }

    if (errors.length > 0) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors
        })
    }

    next()
}

/**
 * Validate saved report body
 */
export function validateSavedReport(req, res, next) {
    const { name } = req.body || {}
    const errors = []

    if (!name || typeof name !== 'string') {
        errors.push({ field: 'name', message: 'Report name is required' })
    } else if (name.length < 1 || name.length > 200) {
        errors.push({ field: 'name', message: 'Report name must be 1-200 characters' })
    }

    if (errors.length > 0) {
        return res.status(400).json({
            error: 'Validation failed',
            details: errors
        })
    }

    next()
}

export default {
    isValidEmail,
    isValidPassword,
    isValidRole,
    isValidDateString,
    isPositiveInteger,
    isValidId,
    isValidStringLength,
    isAlphanumeric,
    sanitizeString,
    validateFolder,
    validateReport,
    validateDashboard,
    validateDataset,
    validateUser,
    validatePagination,
    validateScheduledReport,
    createValidationMiddleware,
    validateReportParams,
    validateSavedReport
}
