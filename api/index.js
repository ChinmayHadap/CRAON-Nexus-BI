import express from "express";
import cors from "cors";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import ExcelJS from "exceljs";
import initSqlJs from "sql.js";

const app = express();
app.use(cors());
app.use(express.json());
app.use(morgan("dev"));

// Load sql.js and the demo database
const SQL = await initSqlJs({
  locateFile: (file) => path.resolve("node_modules/sql.js/dist", file)
});
const dbBytes = fs.readFileSync(path.resolve("db/nexus_demo.sqlite"));
const db = new SQL.Database(new Uint8Array(dbBytes));

function runQuery(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) rows.push(stmt.getAsObject());
  stmt.free();
  return rows;
}

function runUpdate(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const result = stmt.step();
  const lastInsertRowid = db.exec("SELECT last_insert_rowid()")[0]?.values[0]?.[0];
  stmt.free();
  return { result, lastInsertRowid };
}

// Auth stub
app.get("/api/auth/me", (req, res) => {
  res.json({ user: "demo@craon.local", roles: ["Finance", "Branch:PUNE"] });
});

app.get("/api/health", (req, res) => res.json({ ok: true }));

// Helper function to get user ID from roles
function getUserId(userRoles) {
  // Extract user ID from roles or use a default
  const roles = (userRoles || "").split(",").map(r => r.trim()).filter(Boolean);
  const branchRole = roles.find(r => r.startsWith("Branch:"));
  if (branchRole) return branchRole.split(":")[1];
  if (roles.includes("Finance")) return "finance_user";
  if (roles.includes("Management")) return "management_user";
  return "default_user";
}



// Mount Phase 2B routes (JSON-file-based persistence for demo)
import phase2b from './phase2b_routes.mjs';
app.use(phase2b);

// Mount Folder routes (Phase 3 Sprint D Part 2)
import folderRoutes from './folder_routes.mjs';
app.use(folderRoutes);

// Mount SQL Dataset routes (Phase 3 Sprint A)
import sqlDatasetRoutes from './sql_dataset_routes.mjs';
app.use(sqlDatasetRoutes);

// Datasets with role-based filtering
app.get("/api/datasets", (req, res) => {
  const userRoles = req.header("x-user-roles") || "Finance";
  const allDatasets = [
    { name: "sp_sales_register", title: "Sales Register", params: ["FromDate", "ToDate", "GSTIN", "BranchCode"] },
    { name: "sp_sales_by_day", title: "Sales by Day", params: ["FromDate", "ToDate", "GSTIN", "BranchCode"] },
    { name: "sp_sales_by_branch", title: "Sales by Branch", params: ["FromDate", "ToDate", "GSTIN"] }
  ];

  // Filter datasets based on user roles
  const filteredDatasets = allDatasets.filter(dataset =>
    hasDatasetAccess(dataset.name, userRoles)
  );

  res.json(filteredDatasets);
});

function coerceBranchByRole(BranchCode, rolesCsv) {
  const roles = (rolesCsv || "").split(",").map(r => r.trim()).filter(Boolean);
  const branchRole = roles.find(r => r.startsWith("Branch:"));
  if (!BranchCode && branchRole) BranchCode = branchRole.split(":")[1];
  return BranchCode;
}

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

// Role-based dataset access control
function hasDatasetAccess(proc, userRoles) {
  const roles = (userRoles || "").split(",").map(r => r.trim()).filter(Boolean);

  // Finance role has access to all datasets
  if (roles.includes("Finance")) return true;

  // Management role has limited access
  if (roles.includes("Management")) {
    return ["sp_sales_by_day", "sp_sales_by_branch"].includes(proc);
  }

  // Branch roles have access to branch-specific reports
  if (roles.some(r => r.startsWith("Branch:"))) {
    return ["sp_sales_register", "sp_sales_by_branch"].includes(proc);
  }

  return false;
}

// Pagination and sorting helper
function paginateAndSort(rows, query) {
  const { page = 1, pageSize = 1000, sortBy, sortDir = 'asc' } = query;
  const total = rows.length;

  // Apply sorting if specified
  if (sortBy && rows.length > 0 && rows[0].hasOwnProperty(sortBy)) {
    rows.sort((a, b) => {
      const aVal = a[sortBy];
      const bVal = b[sortBy];

      // Handle different data types
      let comparison = 0;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal;
      } else if (aVal instanceof Date && bVal instanceof Date) {
        comparison = aVal.getTime() - bVal.getTime();
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }

      return sortDir === 'desc' ? -comparison : comparison;
    });
  }

  // Apply pagination
  const startIndex = (page - 1) * pageSize;
  const endIndex = startIndex + parseInt(pageSize);
  const paginatedRows = rows.slice(startIndex, endIndex);

  return {
    rows: paginatedRows,
    meta: {
      total,
      page: parseInt(page),
      pageSize: parseInt(pageSize),
      totalPages: Math.ceil(total / pageSize),
      hasNext: endIndex < total,
      hasPrev: page > 1
    }
  };
}

// Run report
app.post("/api/reports/:proc/run", (req, res) => {
  const { proc } = req.params;
  const body = req.body || {};
  const userRoles = req.header("x-user-roles") || "Finance";

  // Check dataset access
  if (!hasDatasetAccess(proc, userRoles)) {
    return res.status(403).json({ error: "Access denied to this dataset" });
  }

  try {
    let rows = [];
    const required = ["FromDate", "ToDate"];
    for (const k of required) {
      if (!body[k]) return res.status(400).json({ error: `Missing param ${k}` });
    }
    if (proc === "sp_sales_register") {
      rows = runSalesRegister({ ...body, UserRoles: userRoles });
    } else if (proc === "sp_sales_by_day") {
      rows = runSalesByDay({ ...body, UserRoles: userRoles });
    } else if (proc === "sp_sales_by_branch") {
      rows = runSalesByBranch({ ...body, UserRoles: userRoles });
    } else {
      return res.status(404).json({ error: `Unknown proc ${proc}` });
    }

    // Apply pagination and sorting
    const result = paginateAndSort(rows, req.query);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Execution failed", details: String(err) });
  }
});

// Export (CSV/XLSX) with access control
app.post("/api/reports/:proc/export", async (req, res) => {
  const { proc } = req.params;
  const { fmt = "csv" } = req.query;
  const body = req.body || {};
  const userRoles = req.header("x-user-roles") || "Finance";

  // Check dataset access
  if (!hasDatasetAccess(proc, userRoles)) {
    return res.status(403).json({ error: "Access denied to this dataset" });
  }

  let rows = [];
  const required = ["FromDate", "ToDate"];
  for (const k of required) {
    if (!body[k]) return res.status(400).json({ error: `Missing param ${k}` });
  }
  if (proc === "sp_sales_register") rows = runSalesRegister({ ...body, UserRoles: userRoles });
  else if (proc === "sp_sales_by_day") rows = runSalesByDay({ ...body, UserRoles: userRoles });
  else if (proc === "sp_sales_by_branch") rows = runSalesByBranch({ ...body, UserRoles: userRoles });
  else return res.status(404).json({ error: `Unknown proc ${proc}` });

  // Note: Exports are not paginated - return full dataset
  const cols = rows.length ? Object.keys(rows[0]) : [];

  if (fmt === "csv") {
    res.setHeader("Content-Type", "text/csv");
    res.setHeader("Content-Disposition", `attachment; filename="${proc}.csv"`);
    res.write(cols.join(",") + "\n");
    for (const r of rows) {
      const line = cols.map(c => String(r[c] ?? "")).join(",");
      res.write(line + "\n");
    }
    res.end();
  } else if (fmt === "xlsx") {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet("Data");
    sheet.addRow(cols);
    rows.forEach(r => sheet.addRow(cols.map(c => r[c])));
    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="${proc}.xlsx"`);
    await workbook.xlsx.write(res);
    res.end();
  } else {
    res.status(400).json({ error: "Unsupported fmt. Use csv or xlsx." });
  }
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => console.log(`Nexus Demo API (sql.js) at http://localhost:${PORT}`));