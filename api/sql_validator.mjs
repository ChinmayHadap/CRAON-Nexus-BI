/**
 * SQL Validator for Ad-hoc SQL Dataset Creation
 * Ensures only safe SELECT queries are allowed
 * Blocks DDL/DML operations and prevents SQL injection
 */

/**
 * Main validation function
 * @param {string} sql - SQL query to validate
 * @returns {{valid: boolean, error?: string, message?: string}}
 */
export function validateSQL(sql) {
    if (!sql || typeof sql !== 'string') {
        return { valid: false, error: 'SQL query is required' }
    }

    const trimmed = sql.trim()
    if (!trimmed) {
        return { valid: false, error: 'SQL query cannot be empty' }
    }

    // Check 1: Must be SELECT only
    const selectCheck = isSELECTOnly(trimmed)
    if (!selectCheck.valid) return selectCheck

    // Check 2: Schema restriction - DISABLED for SAP B1 compatibility
    // const schemaCheck = requireSchemaPrefix(trimmed)
    // if (!schemaCheck.valid) return schemaCheck

    // Check 3: SQL injection prevention
    const injectionCheck = checkSQLInjection(trimmed)
    if (!injectionCheck.valid) return injectionCheck

    // Check 4: No dangerous patterns
    const dangerousCheck = checkDangerousPatterns(trimmed)
    if (!dangerousCheck.valid) return dangerousCheck

    return { valid: true, message: 'SQL validation passed' }
}

/**
 * Ensure query starts with SELECT and doesn't contain DDL/DML keywords
 */
function isSELECTOnly(sql) {
    const upper = sql.toUpperCase()

    // Remove comments first
    const noComments = upper
        .replace(/--[^\n]*/g, '')  // Single-line comments
        .replace(/\/\*[\s\S]*?\*\//g, '')  // Multi-line comments

    // Must start with SELECT (after whitespace)
    const firstKeyword = noComments.trim().split(/\s+/)[0]
    if (firstKeyword !== 'SELECT') {
        return { valid: false, error: 'Only SELECT statements are allowed' }
    }

    // Block dangerous keywords anywhere in query
    const blockedKeywords = [
        'INSERT', 'UPDATE', 'DELETE', 'DROP', 'CREATE', 'ALTER',
        'TRUNCATE', 'EXEC', 'EXECUTE', 'GRANT', 'REVOKE',
        'sp_executesql', 'xp_cmdshell', 'xp_', 'sp_configure'
    ]

    for (const keyword of blockedKeywords) {
        // Use word boundaries to avoid false positives (e.g., "UPDATE_DATE" column)
        const pattern = new RegExp(`\\b${keyword}\\b`, 'i')
        if (pattern.test(sql)) {
            return { valid: false, error: `Blocked keyword detected: ${keyword}` }
        }
    }

    return { valid: true }
}

/**
 * Require queries to use approved schemas (rpt.* or vw.* or dbo.*)
 */
function requireSchemaPrefix(sql, allowedSchemas = ['rpt', 'vw', 'dbo', 'sys', 'nexus']) {
    // Match FROM/JOIN schema.table patterns, supporting brackets
    // Updated regex to handle spaces and various formats
    const fromPattern = /(?:FROM|JOIN)\s+(?:\[?([a-zA-Z_][a-zA-Z0-9_]*)\]?)\s*\.\s*(?:\[?([a-zA-Z_][a-zA-Z0-9_]*)\]?)/gi
    const matches = [...sql.matchAll(fromPattern)]

    if (matches.length === 0) {
        // Be more lenient - if no schema.table found, just warn but allow
        console.warn('No schema.table pattern found, allowing query to proceed')
        return { valid: true }
    }

    for (const match of matches) {
        const schema = match[1].toLowerCase()
        if (!allowedSchemas.includes(schema)) {
            return {
                valid: false,
                error: `Schema '${schema}' not allowed. Use: ${allowedSchemas.join(', ')}`
            }
        }
    }

    return { valid: true }
}

/**
 * Check for common SQL injection patterns
 */
function checkSQLInjection(sql) {
    const injectionPatterns = [
        { pattern: /;[\s\S]*(?:DROP|DELETE|UPDATE|INSERT)/i, name: 'Chained destructive commands' },
        { pattern: /UNION[\s\S]*SELECT/i, name: 'UNION injection' },
        { pattern: /xp_cmdshell/i, name: 'Command execution attempt' },
        { pattern: /INTO\s+OUTFILE/i, name: 'File write attempt' },
        { pattern: /LOAD_FILE/i, name: 'File read attempt' },
        { pattern: /'[\s]*OR[\s]*'1'[\s]*=[\s]*'1/i, name: 'Classic OR injection' },
        { pattern: /'[\s]*OR[\s]*1[\s]*=[\s]*1/i, name: 'Numeric OR injection' }
    ]

    for (const { pattern, name } of injectionPatterns) {
        if (pattern.test(sql)) {
            return { valid: false, error: `Potential SQL injection detected: ${name}` }
        }
    }

    return { valid: true }
}

/**
 * Check for other dangerous patterns
 */
function checkDangerousPatterns(sql) {
    const dangerousPatterns = [
        { pattern: /\bSYSTEM_USER\b/i, name: 'System function access' },
        { pattern: /\bDB_NAME\b\s*\(\s*\)/i, name: 'Database enumeration' },
        // Removed INFORMATION_SCHEMA check - it's commonly used for metadata queries
        // { pattern: /\bINFORMATION_SCHEMA\b/i, name: 'Schema enumeration' },
        // Removed sys. check - it's in allowed schemas
        // { pattern: /\bsys\./i, name: 'System table access' },
        { pattern: /\bSLEEP\s*\(/i, name: 'Timing attack' },
        { pattern: /\bWAITFOR\b/i, name: 'Timing attack' }
    ]

    for (const { pattern, name } of dangerousPatterns) {
        if (pattern.test(sql)) {
            return { valid: false, error: `Dangerous pattern detected: ${name}` }
        }
    }

    return { valid: true }
}

/**
 * Helper to check if SQL contains specific keyword
 */
export function containsKeyword(sql, keyword) {
    const pattern = new RegExp(`\\b${keyword}\\b`, 'i')
    return pattern.test(sql)
}
