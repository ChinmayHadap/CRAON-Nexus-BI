import { runQuery } from './db.mjs'
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { substituteParameters } from './parameter_parser.mjs'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const dbDir = path.join(__dirname, 'db')
const fDatasets = path.join(dbDir, 'sql_datasets.json')

const readJSON = (fp, fb) => { try { return JSON.parse(fs.readFileSync(fp, 'utf8')) } catch { return fb } }

// Helper: Coerce Branch Code based on Roles
function coerceBranchByRole(BranchCode, rolesCsv) {
    const roles = (rolesCsv || "").split(",").map(r => r.trim()).filter(Boolean);
    const branchRole = roles.find(r => r.startsWith("Branch:"));
    if (!BranchCode && branchRole) BranchCode = branchRole.split(":")[1];
    return BranchCode;
}

// SP Implementations
function runSalesRegister({ FromDate, ToDate, GSTIN = null, BranchCode = null, UserRoles = "" }) {
    BranchCode = coerceBranchByRole(BranchCode, UserRoles);
    let sql = `SELECT DocDate, DocNum, CardName, GSTIN, BranchCode, DocTotal
             FROM vw_SalesRegister
             WHERE date(DocDate) BETWEEN date(?) AND date(?)
          `;
    const params = [FromDate, ToDate];
    if (GSTIN) { sql += " AND GSTIN = ?"; params.push(GSTIN); }
    if (BranchCode) { sql += " AND BranchCode = ?"; params.push(BranchCode); }
    sql += " ORDER BY DocDate ASC, DocNum ASC";
    return runQuery(sql, params);
}

function runSalesByDay({ FromDate, ToDate, GSTIN = null, BranchCode = null, UserRoles = "" }) {
    BranchCode = coerceBranchByRole(BranchCode, UserRoles);
    let sql = `SELECT date(DocDate) AS Day, SUM(DocTotal) AS Amount
             FROM vw_SalesRegister
             WHERE date(DocDate) BETWEEN date(?) AND date(?)
          `;
    const params = [FromDate, ToDate];
    if (GSTIN) { sql += " AND GSTIN = ?"; params.push(GSTIN); }
    if (BranchCode) { sql += " AND BranchCode = ?"; params.push(BranchCode); }
    sql += " GROUP BY date(DocDate) ORDER BY Day ASC";
    return runQuery(sql, params);
}

function runSalesByBranch({ FromDate, ToDate, GSTIN = null, UserRoles = "" }) {
    let sql = `SELECT BranchCode AS Branch, SUM(DocTotal) AS Amount
             FROM vw_SalesRegister
             WHERE date(DocDate) BETWEEN date(?) AND date(?)
          `;
    const params = [FromDate, ToDate];
    if (GSTIN) { sql += " AND GSTIN = ?"; params.push(GSTIN); }
    sql += " GROUP BY BranchCode ORDER BY Branch ASC";
    return runQuery(sql, params);
}

/**
 * Execute a Report (SP or SQL)
 * @param {Object} config - Report configuration
 * @param {string} userRoles - User roles for RLS
 */
export async function executeReport(config, userRoles = "") {
    const { proc, dataset_id, dataset_type, params } = config

    // 1. Handle Stored Procedures (Legacy/Built-in)
    if (dataset_type === 'sp' || (!dataset_type && proc)) {
        const procName = proc || config.name // fallback
        const executionParams = { ...params, UserRoles: userRoles }

        if (procName === "sp_sales_register") return runSalesRegister(executionParams);
        if (procName === "sp_sales_by_day") return runSalesByDay(executionParams);
        if (procName === "sp_sales_by_branch") return runSalesByBranch(executionParams);

        throw new Error(`Unknown stored procedure: ${procName}`);
    }

    // 2. Handle Ad-hoc SQL Datasets
    if (dataset_type === 'sql' && dataset_id) {
        // Load dataset definition
        const datasets = readJSON(fDatasets, [])
        const dataset = datasets.find(d => String(d.id) === String(dataset_id))

        if (!dataset) {
            throw new Error(`SQL Dataset not found: ${dataset_id}`);
        }

        // Validate and Substitute parameters
        // Note: RLS for Ad-hoc SQL is not yet implemented (Phase 4). 
        // For now, relies on dataset being created by trusted Admin.
        const sql = SubstituteParamsSafe(dataset.sqlText, params)

        return runQuery(sql)
    }

    throw new Error("Invalid report configuration: missing proc or dataset_id");
}

function SubstituteParamsSafe(sql, params) {
    // Basic substitution
    // TODO: Add safer typing checks here
    return substituteParameters(sql, params)
}
