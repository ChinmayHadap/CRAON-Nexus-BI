# CRAON Nexus Reports – “Paste SQL/SP → Visualize → Save”
**Date:** 2026-01-07

## 0) Executive Summary
- **What we set out to build:** a BI‑style reporting app where a user can **paste a SQL query or point to a stored procedure**, map parameters, **choose visuals**, and **save** as a reusable report/dashboard.
- **Where we are:** core foundations are **working end‑to‑end** (datasets via SPs, parameter UI, run, table/visuals, save to dashboards, export, RBAC, RLS patterns, pagination/sorting). The **“Paste SQL” page** and **one‑screen report builder wizard** are the only major pieces left.
- **What’s next:** implement **Ad‑hoc SQL Dataset** flow, unify the **Report Builder Wizard**, and lock the **Save/Generate/Pin/Export** UX with BI vocabulary (Datasets/Reports/Dashboards/Slicers).

---

## 1) Original Vision (Scope)
1. **Datasets**
   - Source options: **Stored Procedures** (preferred in prod) **or Ad‑hoc SQL** (developer/admin mode).
   - Parameter mapping: detect `@FromDate`, `@ToDate`, `@Branch`, `@GSTIN`, etc. Provide types, defaults, and validators.
   - Save as **Dataset** with metadata (name, description, tags, output schema).

2. **Report Builder**
   - Pick a **Dataset**, set **parameters**, **Run Preview**.
   - Choose chart/table **visualizations** (bar, line, area, pie, donut, KPI, pivot, heatmap, etc.).
   - Add **Slicers** (Date/Branch/GSTIN) and **Format** (number/date, thousands, decimals).
   - **Save** the report; optionally **Pin to Dashboard**.

3. **Dashboards**
   - Multi‑tile layout, cross‑filtering (phase‑2), saved **server‑side**.
   - RBAC and optional RLS enforced via the API/SP patterns.

4. **Exports**
   - **CSV/XLSX** export for any report.

---

## 2) What’s Achieved (Current Capabilities)
- **Datasets (SP mode):** Auto‑discovery/registration of stored procedures (demo uses mocked/seeded sources). Parameter UI is rendered and runs real queries via API.
- **Report Runner:** Executes dataset with parameters; returns data table; **CSV/XLSX export**.
- **Visualizations:** Working set (phase‑1) + **pagination & server‑side sorting** for big tables (Phase‑2A).
- **Slicers:** Prebuilt **Date/Branch/GSTIN** slicers (Phase‑2B).
- **Dashboards:** Create, **Save**, and **Refresh** dashboards (Phase‑2B); screenshot proof captured.
- **Security:** **RBAC** (Finance/Management/Branch roles). **RLS patterns** documented for SPs.
- **Performance:** **Server‑side pagination/sort**; initial load optimized.
- **Studio/API Wiring:** `.env` → `VITE_API_BASE`, Vite proxy for `/api`, error handling; **consistent BI vocabulary** (Datasets/Reports/Dashboards/Slicers; Generate/Save/Pin/Export).
- **Packaging:** Scripts for local run, workspace normalization, and verification; GitHub hygiene files.

> **In short:** SP‑driven datasets → run with params → visualize → export → save to dashboards is **working**. The **“Paste SQL” ad‑hoc dataset creation UI** is the remaining major feature.

---

## 3) Gaps vs Vision
| Area | Gap | Status |
|---|---|---|
| **Ad‑hoc SQL (Paste Query)** | UI to paste SQL, infer parameters, preview, and save as Dataset | **Not implemented** |
| **Unified Report Builder Wizard** | Single page that takes **Dataset → Params → Visual → Save/Pin** | **Partially (spread across pages)** |
| **Visual Library (full 22+)** | Only a subset is enabled by default | **Good; can extend** |
| **Theme/Formatting** | Field formats, conditional colors, number/date presets | **Partial** |
| **Scheduled runs** | Offline export/snapshots | **Out of scope (later)** |

---

## 4) Proposed UX – Exactly What We’re Building
### 4.1 Datasets
- **New Dataset → “Paste SQL”** (admin/dev only)
  - Editor (monospace), sample hint:  
    ```sql
    SELECT DocDate, DocNum, CardName, GSTIN, BranchCode, DocTotal
    FROM rpt.vw_SalesRegister
    WHERE DocDate BETWEEN @FromDate AND @ToDate
      AND (@Branch IS NULL OR BranchCode = @Branch)
      AND (@GSTIN  IS NULL OR GSTIN = @GSTIN);
    ```
  - **Parameter detection**: parse `@Param` tokens; create typed controls:
    - `@FromDate/@ToDate` → date pickers (required)
    - `@Branch`/`@GSTIN` → dropdown from `/api/meta/branches`, `/api/meta/gstins`
  - **Preview** (top 100) → **Save Dataset** (name, description, tags).

- **New Dataset → “Stored Procedure”**
  - Pick SP from the list; the API introspects parameters; same param UI/preview; save metadata.

### 4.2 Report Builder Wizard
- Step 1: **Dataset & Params** → Run Preview  
- Step 2: **Visualize**: choose chart type(s), assign **x/y/series**, add **Slicers**  
- Step 3: **Save** → **Pin to Dashboard** (optional)

### 4.3 Dashboards
- Grid layout; tiles = saved reports; **slicers at top**.  
- **Refresh** runs reports with current slicer context.  
- **Export** tile → CSV/XLSX; **Export Dashboard** → combined Excel (later).

---

## 5) Technical Plan (Ad‑hoc SQL & Wizard)
### 5.1 API
- `POST /api/datasets/sql` — create SQL dataset { name, sqlText, params[] }
- `POST /api/datasets/:id/preview` — run with params (server‑side paging/sort)
- Validation: **allowlist** schema; forbid DDL/DML; enforce `SELECT` only.
- Persist datasets (demo = JSON/SQLite; prod = MSSQL table `nexus.Datasets`).

### 5.2 Studio
- `Datasets → New → Paste SQL` page (Monaco/CodeMirror editor).
- Param inference: regex for `@(\w+)`; default types via a mapping table.
- Reusable **ParamForm** and **Slicer** components.
- **ReportBuilder** unified wizard component; stores config as `SavedReport` JSON.

### 5.3 Data Contracts (Saved Objects)
```json
{
  "id": "ds_123",
  "name": "Sales Register (SQL)",
  "type": "sql",
  "sqlText": "...",
  "params": [
    {"name":"FromDate","type":"date","required":true},
    {"name":"ToDate","type":"date","required":true},
    {"name":"Branch","type":"string","required":false,"source":"meta/branches"},
    {"name":"GSTIN","type":"string","required":false,"source":"meta/gstins"}
  ],
  "createdBy":"...",
  "createdAt":"..."
}
```
```json
{
  "id":"rpt_001",
  "datasetId":"ds_123",
  "title":"Sales by Day",
  "visual":"bar",
  "encodings":{"x":"DocDate","y":"DocTotal","series":"BranchCode"},
  "format":{"y":"#,##0.00"},
  "slicers":{"date":{"field":"DocDate"},"branch":{"field":"BranchCode"},"gstin":{"field":"GSTIN"}},
  "createdAt":"..."
}
```
```json
{
  "id":"db_001",
  "name":"Management KPIs",
  "tiles":[{"reportId":"rpt_001","x":0,"y":0,"w":6,"h":6}],
  "createdAt":"..."
}
```

---

## 6) What’s Already Built (Map to Plan)
- **API & Studio plumbing** (VITE, proxy, error states) ✅
- **Datasets via SPs** (param forms, run, export) ✅
- **Visuals (subset)** + **server‑side paging/sort** ✅
- **Slicers (Date/Branch/GSTIN)** ✅
- **Dashboards: Save & Refresh** ✅
- **RBAC + RLS patterns** ✅
- **Ad‑hoc SQL datasets** ⛳ **NEXT**
- **Unified Report Builder wizard** ⛳ **NEXT**

---

## 7) Acceptance Tests (When We Say “Done”)
1. **Create Dataset from SQL** → params inferred; preview returns rows.
2. **Build Report** → choose visual, slicers apply; **Save** & **Pin**.
3. **Re‑open Saved Report** → values refresh with new slicer dates.
4. **Export** → CSV & XLSX match grid data.
5. **RBAC** → user without “Finance” sees only permitted datasets.
6. **RLS** (when SPs are used) → Branch user cannot see other branches.

---

## 8) Short Task List (2–3 sprints)
- **Sprint A**
  - API endpoints for SQL datasets + validation
  - Studio “Paste SQL” page + param inference
  - Reuse ParamForm & Preview table (paging/sort)
- **Sprint B**
  - Unified Report Builder wizard
  - Save/Pin flows & metadata
  - Visual palette expansion (top 10 charts)
- **Hardening**
  - Format presets, number/date patterns
  - Docs + sample templates (Sales/Purchase/GST)

---

## 9) Notes
- **Production**: prefer **SP‑backed datasets** with RLS enforced in the procedure (documented patterns).  
- **Ad‑hoc SQL**: gated to admin role; SELECT‑only allowlist; per‑company connection string.
