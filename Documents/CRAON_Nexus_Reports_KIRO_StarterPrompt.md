# CRAON Nexus Reports — KIRO Starter Prompt
*Generated: 2026-01-05 12:57:12*

Use this as a **single paste** into KIRO to start building the app. It is deterministic and requires **zero follow-ups**.

---

## Attach these artifacts (if available)
- `CRAON_Nexus_StarterPack_v2.zip`
- `CRAON_Nexus_Reports_KIRO_BuildSpec.md` or `.docx`
- `rpt_sp_sales_register_stub_mssql.sql`
- `rpt_sp_sales_register_stub_hana.sql`

---

## Paste into KIRO

```text
You are KIRO, a senior full-stack engineer + solution architect.

OBJECTIVE
Build **CRAON Nexus Reports** — a reports-only, metadata-driven web app that renders **stored-procedure** results as Tables/Charts/KPIs/Dashboards with login/roles. No ETL. No GST APIs. Supports SQL Server now; keep provider-agnostic with DbProviderFactories so we can switch to SAP HANA later.

DO NOT ASK QUESTIONS. If something is unspecified, use best-practice assumptions and proceed.

INPUT ARTIFACTS (attach if available)
- Starter Pack v2 (zip): CRAON_Nexus_StarterPack_v2.zip
- Build Spec (MD/DOCX): CRAON_Nexus_Reports_KIRO_BuildSpec.md / .docx
- Sample SPs: rpt_sp_sales_register_stub_mssql.sql, rpt_sp_sales_register_stub_hana.sql

SCOPE (IN)
- Register SPs (schema allow-list, default `rpt`), capture params, run with typed inputs
- Visuals: Table, Pivot, KPI, Progress, Bullet, Line, Area, Spline, Bar/Column, Stacked/100%, Combo, Pie/Donut, Waterfall, Funnel, Treemap, Scatter, Bubble, Heatmap, Histogram, Box
- Dashboards (grid of widgets), CSV/Excel export, print view
- Login (cookie) & roles (Admin, ReportUser)
- Exec logs (rows, ms, params, user, timestamp)

SCOPE (OUT)
- Data pipelines/warehouses, GST/e-invoice/e-way APIs, ad-hoc SQL text

TECH STACK
- API: ASP.NET Web API 2 (Framework 4.5), OWIN cookie auth, DbProviderFactories
- DB: SQL Server first; provider switchable to SAP HANA
- UI: React (Vite + TypeScript), Chart.js + plugins (waterfall/treemap/matrix/box), simple CSS
- Hosting: IIS/IIS Express; Studio built to `/app/` path

METADATA SCHEMA (create in target DB)
- `cfg.Dataset (DatasetId, Name, ProcName, TimeoutSec, IsCompanyScoped)`
- `cfg.DatasetParam (DatasetParamId, DatasetId, ParamName, DbType, IsRequired, UiControl, UiSourceSql?, DefaultSource?)`
- `cfg.ReportDef (ReportId, Title, Category, Mode, DatasetId, LayoutJson, IsActive, CreatedBy, CreatedAt)`
- `cfg.ExecLog (ExecId, ReportId?, DatasetId?, RanBy, RanAt, ParamsJson, Rows, DurationMs, Status, ErrorMsg?)`

STORED PROCEDURE CONTRACT
- SPs live under allow-listed schema (default: `rpt`), first result set only
- Recommend params: `@CompanyCode`, `@FromDate`, `@ToDate` (or `@AsOfDate`), optional filters
- For charts, alias columns to expected mapping keys (see below)
- Prefer server-side paging (but UI also supports client paging)

VISUALS & MAPPINGS (alias SP output to these keys)
- Table: any columns
- Pivot: `rowField`, `colField`, `value`
- KPI/Progress/Bullet: `value` (+ `target`, `min`, `max`, `thresholds` optional)
- Line/Area/Spline: `category`, `value`, (`series` optional)
- Bar/Column/Stacked/100%: `category`, `value`, (`series` optional)
- Combo: `category`, `valueBar`, `valueLine`
- Pie/Donut: `category`, `value`
- Waterfall: `step`, `deltaValue`, (`isSubtotal` optional)
- Funnel: `stage`, `value`
- Treemap: `node`, `value`, (`parent` optional)
- Scatter: `x`, `y`, (`series` optional)
- Bubble: `x`, `y`, `size`, (`series` optional)
- Heatmap: `xBin`, `yBin`, `value`
- Histogram: raw `value` OR `binLabel`, `count`
- Box: `group`, `min`, `q1`, `median`, `q3`, `max`

API ENDPOINTS (implement)
- `POST /api/auth/login` (stub: admin/admin) and `POST /api/auth/logout`
- `GET  /api/builder/procs` — list SPs from allow-list schema(s)
- `POST /api/builder/datasets` — register dataset record
- `GET  /api/builder/datasets/{id}/params/discover` — (optional) discover params
- `POST /api/reports/{procName}/run` — execute SP with typed params; return rows (paged)
- `POST /api/reports/{datasetId}/export` — CSV/Excel (server streamed)

REACT MODULES (implement)
- Auth: LoginPage + protected routes
- Builder (Admin): ProcPicker → ParamEditor (DatePicker/TextBox/Dropdown; defaults: `@SESSION:CompanyCode`, `@TODAY`, `@MONTH_START`, `Static`) → VizSelector → FieldMapper → Save (writes ReportDef.LayoutJson)
- Viewer (User): Catalog (search/favorites) → Runner (param UI → run → render) → Export/Print
- Visual engine: registry pattern keyed by `chartType`; Chart.js for core + plugins for waterfall/treemap/matrix/box; simple components for KPI/Progress/Bullet; Pivot placeholder (wire in later)

SECURITY
- Roles: `Admin` (builder) and `ReportUser` (runtime)
- DB login: EXEC on `rpt.*`; SELECT on `cfg.*` only
- HTTPS in prod; basic throttling; sanitize proc name to avoid injection

PERFORMANCE
- Per-dataset timeout, client row caps for previews
- Server-streamed CSV for large exports
- Pagination: SQL Server `OFFSET/FETCH`; HANA `LIMIT/OFFSET`
- Target P95 ≤ 3s for typical runs

FOLDER STRUCTURE
- `/api` → Web API 2 (Controllers: Auth, Builder, Reports; Infrastructure: DbFactory; web.config)
- `/studio` → React app (src/auth, src/builder, src/viewer, src/visuals, src/components; vite config)
- `/ddl` → `metadata_mssql.sql` (cfg tables), plus optional discovery helpers
- `/README.md` → quickstart and hosting notes

DAY-1 IMPLEMENTATION PLAN
1) DB: apply `ddl/metadata_mssql.sql` (create `cfg.*` tables)
2) API: scaffold OWIN startup; implement endpoints above; plug DbProviderFactories; connection string `NexusWarehouse` (System.Data.SqlClient)
3) UI: Vite + TS; Login; ProcPicker (reads `/api/builder/procs`); ReportRunner (test against `rpt.sp_sales_register`)
4) Visual registry: register Table, Line, Bar, Pie now; wire plugins scaffolding
5) Export: CSV (server streamed) and Print view
6) ExecLog: write on every run (rows, duration, params, user/time)

DEFINITION OF DONE (PHASE-1)
- Admin logs in, sees `rpt` procs, registers one, configures params/defaults, picks a visual, maps fields, saves
- User runs report; sees table or chart; can export CSV; print works
- ExecLog captures usage; P95 ≤ 3s on sample

DELIVERABLES (ZIP)
- Source folders (`/api`, `/studio`, `/ddl`, `/README.md`)
- Built Studio (`/studio/dist`) ready to serve at `/app/`
- Sample config in `/api/web.config` with `NexusWarehouse` connection string key
- Seed demo report definition using `rpt.sp_sales_register`

POST-PHASE TODO (not blocking):
- Pivot renderer (react-pivottable or AG Grid pivot mode)
- Dashboard grid editor (drag/drop) and LayoutJson save
- Favorites & categories in Catalog
- Identity 2 store instead of stub login
- HANA provider switch (Sap.Data.Hana) and HANA discovery queries

EXECUTION
Generate the full project with the above structure and working endpoints/UI.
Where data is not present, use the sample SPs provided. Produce:
1) a buildable solution for API and Studio,
2) a runnable demo (IIS Express + Vite preview or static serve),
3) a README with quickstart + environment/config notes,
4) a short smoke-test checklist.
```

---

**Tip:** If KIRO requests clarification, instruct it to proceed with the given assumptions and list any assumptions in its README.
