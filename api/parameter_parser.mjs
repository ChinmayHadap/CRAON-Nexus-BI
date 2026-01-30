import { logger, logError } from './logger.mjs';
/**
 * Parameter Parser for Ad-hoc SQL
 * Detects @parameter tokens and infers types based on naming patterns
 */

/**
 * Parse SQL text to extract parameters and infer their types
 * @param {string} sql - SQL query text
 * @returns {Array<{name: string, type: string, required: boolean, defaultValue: null}>}
 */
export function parseParameters(sql) {
    if (!sql || typeof sql !== 'string') {
        return []
    }

    // Regex to find @ParameterName tokens
    // Matches: @Name, @FromDate, @Branch_Code, etc.
    const paramRegex = /@([a-zA-Z][a-zA-Z0-9_]*)/g
    const matches = [...sql.matchAll(paramRegex)]

    if (matches.length === 0) {
        return []
    }

    // Get unique parameter names (remove duplicates)
    const uniqueParamNames = [...new Set(matches.map(m => m[1]))]

    // Infer type for each parameter based on naming patterns
    const parameters = uniqueParamNames.map(name => ({
        name,
        type: inferType(name),
        required: true,  // Default to required
        defaultValue: null
    }))

    return parameters
}

/**
 * Infer parameter type based on naming patterns
 * @param {string} paramName - Parameter name (without @)
 * @returns {string} - Inferred type: 'date', 'number', 'boolean', or 'string'
 */
export function inferType(paramName) {
    const lower = paramName.toLowerCase()

    // Date inference
    const datePatterns = [
        'date', 'from', 'to', 'start', 'end',
        'posted', 'created', 'modified', 'updated',
        'year', 'month', 'day'
    ]
    for (const pattern of datePatterns) {
        if (lower.includes(pattern)) {
            return 'date'
        }
    }

    // Number inference
    const numberPatterns = [
        'amount', 'total', 'quantity', 'count', 'qty',
        'price', 'value', 'num', 'id', 'code',
        'tax', 'discount', 'rate', 'percent'
    ]
    for (const pattern of numberPatterns) {
        if (lower.includes(pattern)) {
            // Special case: BranchCode, CardCode are strings not numbers
            if (lower.includes('code') && !lower.endsWith('code')) {
                continue
            }
            if (lower.includes('code') && (lower.includes('branch') || lower.includes('card') || lower.includes('gstin'))) {
                continue
            }
            return 'number'
        }
    }

    // Boolean inference
    const booleanPatterns = [
        'is', 'has', 'enabled', 'disabled',
        'active', 'flag', 'allow'
    ]
    for (const pattern of booleanPatterns) {
        if (lower.startsWith(pattern) || lower.includes(`_${pattern}`)) {
            return 'boolean'
        }
    }

    // String is the default
    return 'string'
}

/**
 * Validate parameter names (alphanumeric + underscore, must start with letter)
 */
export function isValidParameterName(name) {
    return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name)
}

/**
 * Get list of all parameters in SQL (may contain duplicates)
 */
export function getAllParameterMatches(sql) {
    const paramRegex = /@([a-zA-Z][a-zA-Z0-9_]*)/g
    return [...sql.matchAll(paramRegex)].map(m => m[1])
}

/**
 * Replace parameters in SQL with values (for preview/execution)
 *
 * @deprecated ⚠️ SECURITY WARNING: This function is vulnerable to SQL injection!
 * Use executeParameterizedQuery() from db/safe_query_executor.mjs instead.
 * This function is kept only for backward compatibility and preview purposes.
 * DO NOT USE for actual query execution!
 *
 * @param {string} sql - SQL with @parameters
 * @param {Object} paramValues - { paramName: value }
 * @returns {string} - SQL with parameters replaced
 */
export function substituteParameters(sql, paramValues) {
    logger.warn('⚠️ substituteParameters() is deprecated and insecure. Use executeParameterizedQuery() instead.')
    let result = sql

    for (const [paramName, value] of Object.entries(paramValues)) {
        const regex = new RegExp(`@${paramName}\\b`, 'gi')

        // Quote string values, leave numbers as-is
        let quotedValue
        if (value === null || value === undefined) {
            quotedValue = 'NULL'
        } else if (Array.isArray(value)) {
            // Handle Multi-Select (Arrays)
            // e.g. ['A', 'B'] -> "'A', 'B'"
            // Intended for use with IN (@Param)
            quotedValue = value.map(v => {
                if (typeof v === 'string') {
                    return `'${v.replace(/'/g, "''")}'`
                }
                return String(v)
            }).join(', ')

            if (quotedValue === '') quotedValue = 'NULL' // Avoid syntax error for IN ()
        } else if (typeof value === 'string') {
            // Escape single quotes for SQL
            const escaped = value.replace(/'/g, "''")
            quotedValue = `'${escaped}'`
        } else {
            quotedValue = String(value)
        }

        result = result.replace(regex, quotedValue)
    }

    return result
}
