/**
 * Utility to detect which parameters a dataset actually uses
 * Returns: { hasFromDate, hasToDate, hasBranch, hasGSTIN }
 */
export function detectDatasetParameters(sql) {
    if (!sql || typeof sql !== 'string') {
        return { hasFromDate: false, hasToDate: false, hasBranch: false, hasGSTIN: false }
    }

    const upperSql = sql.toUpperCase()

    return {
        hasFromDate: /@FROMDATE\b/i.test(sql),
        hasToDate: /@TODATE\b/i.test(sql),
        hasBranch: /@BRANCH/i.test(sql) || /@BRANCHCODE\b/i.test(sql),
        hasGSTIN: /@GSTIN\b/i.test(sql)
    }
}
