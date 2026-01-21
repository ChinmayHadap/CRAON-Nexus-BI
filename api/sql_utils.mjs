/**
 * Sanitizes a SQL identifier (table/column name) to prevent injection
 * Allows alphanumeric, underscore, and dot.
 * Returns null if invalid or 'DEFAULT_COLUMN' if provided default.
 */
export function sanitizeIdentifier(identifier, fallback = null) {
    if (!identifier || typeof identifier !== 'string') return fallback

    // Only allow alphanumeric, underscores, and dots (for schema.table or alias.column)
    // Also allow spaces if user provided [Column Name] style, but let's restrict to safe chars first.
    // If it contains anything weird, reject.
    if (/^[a-zA-Z0-9_\.]+$/.test(identifier)) {
        return identifier
    }

    // Check for [Brackets]
    if (/^\[[a-zA-Z0-9_\.\s]+\]$/.test(identifier)) {
        return identifier
    }

    return fallback
}

/**
 * Checks if a query is safe to be wrapped in subquery (Selects)
 * Handles WITH clauses.
 */
export function isSelectQuery(sql) {
    if (!sql) return false
    const s = sql.trim().toUpperCase()
    return s.startsWith('SELECT') || s.startsWith('WITH')
}

/**
 * Wraps a SELECT query with Pagination (MSSQL)
 * Returns query template with placeholders for parameterized execution
 * @returns {{sql: string, params: Object} | null}
 */
export function buildPaginatedQuery(originalSql, page, pageSize, sortColumn, sortDirection) {
    const isCTE = originalSql.trim().toUpperCase().startsWith('WITH')

    // For CTE, we need to extract the CTE definitions vs the final SELECT.
    // That is hard to parse reliably with regex.
    // Strategy: Wrap the whole thing in a CTE?
    // WITH PagingCTE AS ( <original_sql> ) ...
    // But if original_sql already has WITH, we can't nest WITH properly without parsing.

    // Alternative:
    // SELECT * FROM ( <original_sql> ) AS PagedWrapper ...
    // Does MSSQL allow subquery with CTE?
    // "SELECT * FROM (WITH ... SELECT ...) AS T" -> NO, Syntax Error.

    // If it's a CTE, we can't easily wrap it in `( ... ) AS Alias`.
    // We'd have to use `EXEC sp_executesql` or parse it.
    // For now, let's support standard SELECT. If CTE, we fallback to no pagination or error?
    // Or we rely on the user to write paginatable SQL?
    // The requirement is "Move pagination/sorting into SQL".
    // Most datasets are `SELECT * FROM ...`.

    if (isCTE) {
        // Fallback for CTEs: Can't easily wrap without full parser.
        // Return null to indicate "Can't paginate in SQL automatically"
        return null
    }

    const safeSortCol = sanitizeIdentifier(sortColumn, '(SELECT NULL)')
    const safeDir = (sortDirection === 'desc' || sortDirection === 'DESC') ? 'DESC' : 'ASC'

    // SECURITY FIX: Use parameterized values instead of direct injection
    const offset = page * pageSize

    // Return SQL with placeholders and values separately
    // This prevents SQL injection of numeric values
    const sql = `
      SELECT * FROM (${originalSql}) AS PaginatedQuery
      ORDER BY ${safeSortCol} ${safeDir}
      OFFSET @PaginationOffset ROWS
      FETCH NEXT @PaginationPageSize ROWS ONLY
    `

    return {
        sql,
        params: {
            PaginationOffset: offset,
            PaginationPageSize: pageSize
        }
    }
}

export function buildCountQuery(originalSql) {
    const isCTE = originalSql.trim().toUpperCase().startsWith('WITH')
    if (isCTE) return null

    return `SELECT COUNT(*) as total FROM (${originalSql}) AS CountQuery`
}
