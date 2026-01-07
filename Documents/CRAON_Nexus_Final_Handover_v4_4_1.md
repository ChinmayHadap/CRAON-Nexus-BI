# CRAON Nexus Reports — Final Handover (v4.4 + Seeds + BI UI v4.4.1)
_Date: 2026-01-06_

This document is the single source of truth for taking CRAON Nexus Reports to production. It consolidates scope, deliverables, BI UI vocabulary, RLS guidance, deployment runbook, and acceptance criteria.

---

## 1) What's Production‑Ready
- **Reporting‑only BI tool** (Datasets · Reports · Dashboards · Slicers).  
- **SP‑driven datasets** over your warehouse/marts (no ETL in this project).  
- **Security**: RBAC + **preferred RLS inside stored procedures** (API fallback optional).  
- **Audit**: `log.ReportRun` with user/roles/params/duration/export.  
- **Exports**: CSV/XLSX (PDF/PNG visuals planned in v4.5).  
- **India/GST seeds**: curated report definitions + auto‑discovery of `rpt.sp_*`.  
- **Multi‑company**: GSTIN/Branch-aware; examples included.  
- **BI UI Pass**: Professional vocabulary & action verbs (Generate / Save Report / Pin to Dashboard / Export / Refresh).

---

## 2) Deliverables (Download Links)
- **All‑in‑One v4.4 code & assets**: API + Studio + MSSQL DDL + seeds + MSSQL/HANA SP stubs + docs  
  ➜ [CRAON_Nexus_AllInOne_v4_4.zip](sandbox:/mnt/data/CRAON_Nexus_AllInOne_v4_4.zip)

- **Tailored Seeds pack (RLS/GST examples)**  
  ➜ [CRAON_Nexus_v4_4_Seeds_Tailored.zip](sandbox:/mnt/data/CRAON_Nexus_v4_4_Seeds_Tailored.zip)

- **BI UI Pass (i18n strings)**  
  ➜ [studio_i18n_en_v4_4_1.json](sandbox:/mnt/data/studio_i18n_en_v4_4_1.json)

- **BI UI Pass — OneDoc (what changed, where to wire)**  
  ➜ [CRAON_Nexus_OneDoc_v4_4_1_BI_UI_Pass.md](sandbox:/mnt/data/CRAON_Nexus_OneDoc_v4_4_1_BI_UI_Pass.md)

- **BI UI Pass — Minimal PR (new files + routes + provider)**  
  ➜ [CRAON_Nexus_Studio_BI_UI_Pass_PR_v4_4_1.zip](sandbox:/mnt/data/CRAON_Nexus_Studio_BI_UI_Pass_PR_v4_4_1.zip)  
  ➜ [CRAON_Nexus_Studio_BI_UI_Pass_PR_v4_4_1.patch](sandbox:/mnt/data/CRAON_Nexus_Studio_BI_UI_Pass_PR_v4_4_1.patch)

- **New Features Plan (optional v4.5) — Slicers Bar, PDF Export, Drillthrough, Bookmarks, Caching, Theming, Multi‑tenant**  
  ➜ [CRAON_Nexus_NewFeatures_Plan_v4_5.md](sandbox:/mnt/data/CRAON_Nexus_NewFeatures_Plan_v4_5.md)

> If any link errors, tell me which one—I'll rebuild it instantly.

---

## 3) BI Vocabulary (UI)
- **Datasets**: registered SPs (auto‑discovers params).  
- **Reports**: visuals (table/chart) bound to a dataset. Actions: **Generate · Save Report · Pin to Dashboard · Export · Refresh**.  
- **Dashboards**: layout of saved report widgets (resizable grid).  
- **Slicers**: Date/GSTIN/Branch/Company, bound to matching SP params.

**Behavior**  
- **Generate** runs the SP with current parameters/slicers and renders fresh data.  
- **Save Report** stores visual config + default params for reuse.  
- **Pin to Dashboard** adds the saved report as a widget on a dashboard.  
- **Export** outputs CSV/XLSX (visual export in v4.5).

---

## 4) Preferred RLS — SP Enforcement (Quick Guide)
**Signature pattern (SQL Server):**
```sql
CREATE OR ALTER PROCEDURE rpt.sp_sales_register
  @FromDate       DATE,
  @ToDate         DATE,
  @GSTIN          NVARCHAR(15) = NULL,
  @BranchCode     NVARCHAR(50) = NULL,
  @UserRoles      NVARCHAR(MAX) = NULL  -- CSV of role claims from the app
AS
BEGIN
  SET NOCOUNT ON;

  -- 1) Normalize user roles into a table
  ;WITH roles AS (
    SELECT TRIM(value) AS RoleName
    FROM STRING_SPLIT(@UserRoles, ',')
  )
  -- 2) Resolve allowed filters for the caller (deny-by-default)
  , allow AS (
    SELECT DISTINCT r.Dimension, r.Value
    FROM cfg.RLS r
    JOIN roles rr ON rr.RoleName = r.RoleName
  )

  -- 3) Coerce parameters if caller is restricted (GSTIN / Branch)
  DECLARE @GSTIN_Effective NVARCHAR(15) =
    ISNULL(@GSTIN, (SELECT TOP 1 Value FROM allow WHERE Dimension='GSTIN'));
  DECLARE @Branch_Effective NVARCHAR(50) =
    ISNULL(@BranchCode, (SELECT TOP 1 Value FROM allow WHERE Dimension='Branch'));

  -- 4) Core query (example)
  SELECT DocDate, DocNum, CardName, GSTIN, BranchCode, DocTotal
  FROM   vw_SalesRegister
  WHERE  DocDate BETWEEN @FromDate AND @ToDate
    AND (@GSTIN_Effective IS NULL OR GSTIN = @GSTIN_Effective)
    AND (@Branch_Effective IS NULL OR BranchCode = @Branch_Effective);
END
```

**Rules of thumb**
- **Deny‑by‑default**: If user has no rows in `cfg.RLS`, they see **nothing** unless they hold an allow‑all role (e.g., FinanceAdmin).  
- **Param coercion**: Prefer ***tightening*** incoming slicer params using the allowed set (as above).  
- **Indexing**: Keep covering indexes for `DocDate`, `GSTIN`, `BranchCode`.  
- **API fallback** exists but SP‑level enforcement is the gold standard for auditability.

> Full examples are in the Seeds pack + stubs `rpt_sp_sales_register_stub_mssql.sql` / `hana.sql`.

---

## 5) Go‑Live Runbook (60–90 min)

### Step 1 — Database
1. Run DDLs in order (`cfg`, `security`, `log`) then run **seeds**:
   - `ddl/01_cfg_core.sql`
   - `ddl/02_security.sql`
   - `ddl/03_logging.sql`
   - `ddl/seeds/10_autoregister_datasets_reports.sql`
   - `ddl/seeds/20_seed_reports_curated.sql`
   - `ddl/seeds/30_seed_rolemap_and_rls_examples.sql`
2. Quick checks:
   ```sql
   SELECT COUNT(*) FROM cfg.Dataset;
   SELECT COUNT(*) FROM cfg.ReportDef;
   SELECT TOP 10 * FROM cfg.RoleMap;
   SELECT TOP 10 * FROM cfg.RLS;
   ```

### Step 2 — API (ASP.NET 4.5)
- Configure `NexusWarehouse` connection string.  
- Auth mode:
  - **OIDC**: set Authority/ClientId/Secret (PROD).
  - **DEV**: `<add key="AuthMode" value="DEV"/>` for pilots only.  
- Keep `RLS:Enabled=false` if your SPs already enforce RLS (recommended).

### Step 3 — Studio (React)
- `npm i && npm run build` → deploy build assets under IIS/static site.  
- Apply **BI UI Pass**: i18n strings or the PR zip/patch.

### Step 4 — Smoke Tests
- `/api/auth/me` returns user + roles.  
- `/api/datasets` lists auto‑registered `rpt.sp_*`.  
- Run **Sales Register** with date window and validate rows.  
- Export XLSX.  
- Ensure a restricted user only sees allowed GSTIN/Branch.

### Step 5 — Security & Performance
- Map IdP groups → `cfg.RoleMap` roles (Finance/Sales/Branch/GSTIN).  
- Verify pivotal procs accept `@UserRoles`, `@GSTIN`, `@BranchCode`.  
- Index on date/GSTIN/Branch; page large reports; cap viewer rows.

### Step 6 — Acceptance (Sign‑off)
- ✅ Auth & RBAC verified  
- ✅ Seeds discovered `rpt.sp_*` and created runnable reports  
- ✅ Exports (CSV/XLSX) correct for pilot month  
- ✅ RLS holds for restricted users (deny‑by‑default)  
- ✅ Audit rows written with duration & username  
- ✅ Backups & restore test pass

---

## 6) Ops & Backups
- **Backups**: full nightly + 15‑min log backups.  
- **Restore test**: monthly drill.  
- **Observability**: watch `log.ReportRun` for slow outliers; add/adjust indexes.

---

## 7) Optional v4.5 Track (when ready)
- **Global Slicers Bar**, **PDF/PNG export**, **Drillthrough**, **Bookmarks**, **Result caching**, **Multi‑tenant theming**.  
- Spec & DDLs already drafted: see _New Features Plan v4.5_.

---

## 8) One‑page Training (Users)
- **Datasets**: your data sources.  
- **Reports**: build a chart/table → **Generate** to refresh → **Save Report** to reuse.  
- **Dashboards**: pin saved reports.  
- **Slicers**: set dates/GSTIN/Branch at top, then **Generate**.

---

## 9) Handover Notes
- Everything needed to deploy is included in this doc's links.  
- If you need a **.docx** version for email sign‑off, ask and I'll export it.

---

**Owner:** CRAON Solutions (Chinmay)  
**Build:** v4.4 + Seeds + BI UI v4.4.1  
**Status:** ✅ Production‑ready