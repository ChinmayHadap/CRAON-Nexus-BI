/**
 * Safe Query Executor
 * Provides secure methods for executing SQL queries with proper parameterization
 * Prevents SQL injection by using MSSQL parameterized queries
 */

import { getPool } from './mssql_client.mjs';
import sql from 'mssql';

/**
 * Executes a stored procedure with parameters using proper MSSQL parameterization
 * @param {string} procName - Name of stored procedure (e.g., 'sp_SalesRegister')
 * @param {Object} params - Parameters object { ParamName: value }
 * @returns {Promise<{recordset: Array, rowsAffected: Array}>}
 */
export async function executeStoredProcedure(procName, params = {}) {
    const pool = await getPool();
    const request = pool.request();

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

    return {
        recordset: result.recordset || [],
        rowsAffected: result.rowsAffected || []
    };
}

/**
 * Executes ad-hoc SQL with parameters using proper parameterization
 * @param {string} sql - SQL query with @param1, @param2 placeholders
 * @param {Object} params - Parameters object { param1: value, param2: value }
 * @returns {Promise<{rows: Array, original: Object}>}
 */
export async function executeParameterizedQuery(sql, params = {}) {
    const pool = await getPool();
    const request = pool.request();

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
    const result = await request.query(sql);

    return {
        rows: result.recordset || [],
        original: result
    };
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

export default {
    executeStoredProcedure,
    executeParameterizedQuery,
    buildStoredProcedureCall,
    isValidIdentifier,
    isValidParameterName
};
