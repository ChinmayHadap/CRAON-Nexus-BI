/**
 * Safe Query Executor
 * Provides secure methods for executing SQL queries with proper parameterization
 * Prevents SQL injection by using MSSQL parameterized queries
 * Includes query timeout limits, result size limits, and performance metrics
 */

import { getPool } from './mssql_client.mjs';
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const sql = require('mssql');
import { logger, logQuery } from '../logger.mjs';

// Query Performance Configuration
const QUERY_CONFIG = {
    // Timeout limits (in milliseconds)
    DEFAULT_TIMEOUT: 30000,        // 30 seconds - default for most queries
    SHORT_TIMEOUT: 10000,           // 10 seconds - for simple lookups
    LONG_TIMEOUT: 60000,            // 60 seconds - for complex reports
    EXPORT_TIMEOUT: 120000,         // 2 minutes - for large exports

    // Result size limits
    DEFAULT_MAX_ROWS: 1000,         // Default maximum rows to return
    LOOKUP_MAX_ROWS: 100,           // Maximum for lookup/list queries
    REPORT_MAX_ROWS: 10000,         // Maximum for standard reports
    EXPORT_MAX_ROWS_CSV: 10000,     // Maximum for CSV exports
    EXPORT_MAX_ROWS_XLSX: 50000,    // Maximum for Excel exports

    // Performance monitoring thresholds
    SLOW_QUERY_THRESHOLD: 5000,     // Log warning if query takes > 5 seconds
    CRITICAL_QUERY_THRESHOLD: 10000 // Log error if query takes > 10 seconds
};

// Query execution statistics
let queryStats = {
    totalQueries: 0,
    slowQueries: 0,
    failedQueries: 0,
    totalExecutionTime: 0
};

/**
 * Executes a stored procedure with parameters using proper MSSQL parameterization
 * @param {string} procName - Name of stored procedure (e.g., 'sp_SalesRegister')
 * @param {Object} params - Parameters object { ParamName: value }
 * @param {Object} options - Execution options { timeout, maxRows, metrics }
 * @returns {Promise<{recordset: Array, rowsAffected: Array, executionTime?: number, rowCount?: number}>}
 */
export async function executeStoredProcedure(procName, params = {}, options = {}) {
    const startTime = Date.now();
    const timeout = options.timeout || QUERY_CONFIG.DEFAULT_TIMEOUT;
    const maxRows = options.maxRows || null; // null = no limit
    const collectMetrics = options.metrics !== false; // default: true

    try {
        const pool = await getPool();
        const request = pool.request();

        // Set query timeout
        request.timeout = timeout;

        // Validate procedure name (prevent SQL injection in proc name)
        if (!isValidIdentifier(procName)) {
            throw new Error(`Invalid stored procedure name: ${procName}`);
        }

        // Add parameters to request using proper MSSQL types
        for (const [paramName, value] of Object.entries(params)) {
            // Validate parameter name
            if (!isValidParameterName(paramName)) {
                throw new Error(`Invalid parameter name: ${paramName}`);
            }

            // Add parameter with type inference
            addParameter(request, paramName, value);
        }

        // Execute stored procedure
        const result = await request.execute(procName);

        // Apply result size limit if specified
        let recordset = result.recordset || [];
        let wasLimited = false;
        if (maxRows && recordset.length > maxRows) {
            recordset = recordset.slice(0, maxRows);
            wasLimited = true;
        }

        const executionTime = Date.now() - startTime;

        // Collect metrics
        if (collectMetrics) {
            recordQueryMetrics(procName, executionTime, recordset.length, null);
        }

        const response = {
            recordset,
            rowsAffected: result.rowsAffected || []
        };

        // Add metadata if metrics are enabled
        if (collectMetrics) {
            response.executionTime = executionTime;
            response.rowCount = recordset.length;
            if (wasLimited) {
                response.limited = true;
                response.maxRows = maxRows;
            }
        }

        return response;

    } catch (error) {
        const executionTime = Date.now() - startTime;
        if (collectMetrics) {
            recordQueryMetrics(procName, executionTime, 0, error);
        }

        // Add context to error
        error.query = `EXEC ${procName}`;
        error.executionTime = executionTime;
        throw error;
    }
}

/**
 * Executes ad-hoc SQL with parameters using proper parameterization
 * @param {string} sqlText - SQL query with @param1, @param2 placeholders
 * @param {Object} params - Parameters object { param1: value, param2: value }
 * @param {Object} options - Execution options { timeout, maxRows, metrics }
 * @returns {Promise<{rows: Array, original: Object, executionTime?: number, rowCount?: number}>}
 */
export async function executeParameterizedQuery(sqlText, params = {}, options = {}) {
    const startTime = Date.now();
    const timeout = options.timeout || QUERY_CONFIG.DEFAULT_TIMEOUT;
    const maxRows = options.maxRows || null; // null = no limit
    const collectMetrics = options.metrics !== false; // default: true

    try {
        const pool = await getPool();
        const request = pool.request();

        // Set query timeout
        request.timeout = timeout;

        // Add parameters to request
        for (const [paramName, value] of Object.entries(params)) {
            // Validate parameter name
            if (!isValidParameterName(paramName)) {
                throw new Error(`Invalid parameter name: ${paramName}`);
            }

            // Add parameter with type inference
            addParameter(request, paramName, value);
        }

        // Execute query
        const result = await request.query(sqlText);

        // Apply result size limit if specified
        let rows = result.recordset || [];
        let wasLimited = false;
        if (maxRows && rows.length > maxRows) {
            rows = rows.slice(0, maxRows);
            wasLimited = true;
        }

        const executionTime = Date.now() - startTime;

        // Collect metrics
        if (collectMetrics) {
            // Extract query type (SELECT, INSERT, etc.) for metrics
            const queryType = sqlText.trim().split(/\s+/)[0].toUpperCase();
            recordQueryMetrics(`${queryType} query`, executionTime, rows.length, null);
        }

        const response = {
            rows,
            original: result
        };

        // Add metadata if metrics are enabled
        if (collectMetrics) {
            response.executionTime = executionTime;
            response.rowCount = rows.length;
            if (wasLimited) {
                response.limited = true;
                response.maxRows = maxRows;
            }
        }

        return response;

    } catch (error) {
        const executionTime = Date.now() - startTime;
        if (collectMetrics) {
            recordQueryMetrics('FAILED query', executionTime, 0, error);
        }

        // Add context to error
        error.query = sqlText;
        error.executionTime = executionTime;
        throw error;
    }
}

/**
 * Adds a parameter to MSSQL request with proper type inference
 * @param {Object} request - MSSQL request object
 * @param {string} paramName - Parameter name (without @)
 * @param {*} value - Parameter value
 */
function addParameter(request, paramName, value) {
    // const sql = await import('mssql'); // Moved to top level

    if (value === null || value === undefined) {
        // NULL values
        request.input(paramName, sql.NVarChar, null);
    } else if (Array.isArray(value)) {
        // Array values - convert to comma-separated string for IN clauses
        // MSSQL doesn't support array parameters directly
        const stringValue = value.map(v => String(v)).join(',');
        request.input(paramName, sql.NVarChar, stringValue);
    } else if (typeof value === 'boolean') {
        request.input(paramName, sql.Bit, value);
    } else if (typeof value === 'number') {
        // Check if integer or decimal
        if (Number.isInteger(value)) {
            request.input(paramName, sql.Int, value);
        } else {
            request.input(paramName, sql.Decimal(18, 2), value);
        }
    } else if (value instanceof Date) {
        request.input(paramName, sql.DateTime, value);
    } else if (typeof value === 'string') {
        // Try to parse as date if it looks like a date
        if (isDateString(value)) {
            const parsedDate = new Date(value);
            if (!isNaN(parsedDate.getTime())) {
                request.input(paramName, sql.DateTime, parsedDate);
                return;
            }
        }
        // String value
        request.input(paramName, sql.NVarChar, value);
    } else {
        // Default to string
        request.input(paramName, sql.NVarChar, String(value));
    }
}

/**
 * Checks if a string looks like a date
 * @param {string} str
 * @returns {boolean}
 */
function isDateString(str) {
    // Check for common date patterns
    const datePatterns = [
        /^\d{4}-\d{2}-\d{2}$/,           // YYYY-MM-DD
        /^\d{2}\/\d{2}\/\d{4}$/,         // DD/MM/YYYY or MM/DD/YYYY
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/, // ISO datetime
    ];

    return datePatterns.some(pattern => pattern.test(str));
}

/**
 * Validates SQL identifier (table name, procedure name, etc.)
 * @param {string} identifier
 * @returns {boolean}
 */
function isValidIdentifier(identifier) {
    if (!identifier || typeof identifier !== 'string') {
        return false;
    }

    // Allow alphanumeric, underscore, dot (for schema.proc)
    // Optionally allow brackets [dbo].[ProcName]
    return /^[\[\]a-zA-Z0-9_\.]+$/.test(identifier);
}

/**
 * Validates parameter name (must start with letter, alphanumeric + underscore)
 * @param {string} name
 * @returns {boolean}
 */
function isValidParameterName(name) {
    if (!name || typeof name !== 'string') {
        return false;
    }

    return /^[a-zA-Z][a-zA-Z0-9_]*$/.test(name);
}

/**
 * Safely builds EXEC statement for stored procedure
 * Returns an object with { sql, params } for use with executeParameterizedQuery
 * @param {string} procName - Stored procedure name
 * @param {Object} params - Parameters object
 * @returns {{sql: string, params: Object}}
 */
export function buildStoredProcedureCall(procName, params = {}) {
    if (!isValidIdentifier(procName)) {
        throw new Error(`Invalid stored procedure name: ${procName}`);
    }

    // Build parameter list for EXEC statement using @p1, @p2 style
    const paramKeys = Object.keys(params);
    const paramList = paramKeys.map((key, index) => `@${key} = @p${index + 1}`).join(', ');

    const sql = paramList ? `EXEC ${procName} ${paramList}` : `EXEC ${procName}`;

    // Create params object with numeric keys for parameterized query
    const numericParams = {};
    paramKeys.forEach((key, index) => {
        numericParams[`p${index + 1}`] = params[key];
    });

    return { sql, params: numericParams };
}

/**
 * Records query execution metrics
 * @param {string} queryName - Query identifier (proc name or query type)
 * @param {number} executionTime - Execution time in milliseconds
 * @param {number} rowCount - Number of rows returned
 * @param {Error|null} error - Error if query failed
 */
function recordQueryMetrics(queryName, executionTime, rowCount, error) {
    queryStats.totalQueries++;
    queryStats.totalExecutionTime += executionTime;

    if (error) {
        queryStats.failedQueries++;
        logger.error({ queryName, executionTime, error: error.message }, `Query ${queryName} failed after ${executionTime}ms`);
    } else if (executionTime > QUERY_CONFIG.CRITICAL_QUERY_THRESHOLD) {
        queryStats.slowQueries++;
        logger.error({ queryName, executionTime, rowCount }, `CRITICAL SLOW QUERY: ${queryName} took ${executionTime}ms`);
    } else if (executionTime > QUERY_CONFIG.SLOW_QUERY_THRESHOLD) {
        queryStats.slowQueries++;
        logger.warn({ queryName, executionTime, rowCount }, `SLOW QUERY: ${queryName} took ${executionTime}ms`);
    } else {
        logQuery(queryName, executionTime, rowCount);
    }
}

/**
 * Gets current query execution statistics
 * @returns {Object} Query statistics
 */
export function getQueryStats() {
    return {
        ...queryStats,
        averageExecutionTime: queryStats.totalQueries > 0
            ? Math.round(queryStats.totalExecutionTime / queryStats.totalQueries)
            : 0,
        successRate: queryStats.totalQueries > 0
            ? ((queryStats.totalQueries - queryStats.failedQueries) / queryStats.totalQueries * 100).toFixed(2) + '%'
            : '100%'
    };
}

/**
 * Resets query statistics (useful for testing or periodic resets)
 */
export function resetQueryStats() {
    queryStats = {
        totalQueries: 0,
        slowQueries: 0,
        failedQueries: 0,
        totalExecutionTime: 0
    };
}

/**
 * Gets query configuration constants
 * @returns {Object} Query configuration
 */
export function getQueryConfig() {
    return { ...QUERY_CONFIG };
}

// Export QUERY_CONFIG as named export for convenience
export { QUERY_CONFIG };

export default {
    executeStoredProcedure,
    executeParameterizedQuery,
    buildStoredProcedureCall,
    isValidIdentifier,
    isValidParameterName,
    getQueryStats,
    resetQueryStats,
    getQueryConfig,
    QUERY_CONFIG
};
