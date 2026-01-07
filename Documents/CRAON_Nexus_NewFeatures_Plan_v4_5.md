# CRAON Nexus Reports — New Features Analysis & Plan (v4.5) — 2026-01-06

> **Context**: CRAON Nexus is a **reporting‑only** web app (React Studio + ASP.NET 4.5 API + SQL Server). v4.4 shipped with:
> auto‑registration of `rpt.sp_*`, curated report seeds, OIDC/DEV auth, RBAC, optional RLS fallback (pref: SP‑enforced), exports (CSV/XLSX), audit logs, and a drag‑drop dashboard builder (JSON paste to DB).
>
> **This document analyzes and specifies all “new things” suggested post‑v4.4, consolidating them into a single, implementation‑ready plan.**

---

## 0) What’s New vs v4.4 (Executive Delta)

1. **Dashboard Builder Persistence API** — Save/Load dashboards through API with versioning & RBAC.
2. **Global Slicers & Date Pickers** — Parameter binding to SPs + per‑widget local filters.
3. **Advanced Chart Gallery (22+ types)** — Unified chart config model; defaults; validation.
4. **Drillthrough & Cross‑Filtering** — Row/point actions that open another report with auto‑params.
5. **Bookmarks & Personal Views** — User‑specific saved states; shareable links.
6. **PDF/PNG Export** — Server‑side rendering for reports/dashboards.
7. **Result Caching** — Time‑boxed cache for SP results (proc+params+roles).
8. **Multi‑Tenant Awareness** — Tenant scoping for datasets/reports/dashboards.
9. **Stronger RLS** — Param coercion, contract checks, test harness.
10. **Audit & Observability** — Enriched `log.ReportRun`; simple health/metrics endpoints.
11. **White‑Label/Theming** — Logo/brand pack; theme tokens; per‑tenant branding.
12. **Data Masking & PII** — Column‑level masks via policy + role exceptions.

Each item below includes: *Why, UX, API, DB, Security, Dependencies, Risks, Rollout, Acceptance.*

---

## 1) Dashboard Builder Persistence API

**Why**: v4.4 required copy‑pasting JSON into DB. Persistence streamlines UX and enables versioning & RBAC.

**UX**:
- Builder has **Save**, **Save As**, **Publish**, **Revert**.
- Viewer loads **published** version by default; authors can opt‑in to draft view.

**API**:
- `GET /api/dashboards` → list (RBAC‑filtered, published only unless `?includeDraft=true` & user is author/admin).
- `GET /api/dashboards/{{id}}` → returns `{ meta, layoutJson, version, isDraft }`.
- `POST /api/dashboards` → create draft.
- `PUT /api/dashboards/{{id}}` → update draft layout/meta.
- `POST /api/dashboards/{{id}}/publish` → version bump, publish current draft.
- `POST /api/dashboards/{{id}}/revert?toVersion=x` → restore older version.

**DB (new/changes)**:
- `cfg.Dashboard` (+) `OwnerId NVARCHAR(256)`, `TenantId INT NULL`, `IsDraft BIT`, `Version INT`, `PublishedAt DATETIME`, `Tags NVARCHAR(400)`.
- `cfg.Dashboard_History` (id, dashboardId, version, layoutJson, editedBy, editedAt, notes).

**Security**:
- RBAC on list/read/write (Owner/Admin edit; others view if role matches).
- Tenant filter (see §7).

**Dependencies**: None beyond existing metadata DB.

**Risks**: Layout bloat; mitigate by history retention.

**Rollout**: Migrate existing dashboards to published v1 and set owner=admin.

**Acceptance**:
- Create draft, edit, publish; revert to previous version; RBAC enforced.

---

## 2) Global Slicers & Date Pickers

**Why**: Standard BI behavior; reduces SP rewrites and enables quick ad‑hoc filtering.

**UX**:
- Top **Slicers Bar**: Date range, Company, GSTIN, Branch, Item.
- Per‑widget **Local Filters** panel.
- “Apply to all” / “Apply to selected widgets” toggle.

**API**:
- Slicer state is sent with run requests; the API merges with report params and injects to SPs that define matching params.

**DB (new)**:
- `cfg.SlicerDef` (id, name, paramName, type, sourceQuery, defaultJson, tenantId).
- `cfg.Dashboard_Slicer` (dashboardId, slicerId, scope [global|widgetId list], order).

**Security**:
- Slicer source queries must be **RLS aware** (use `@UserRoles`).

**Dependencies**: SPs should accept matching params (`@FromDate`, `@ToDate`, `@GSTIN`, `@BranchCode`, etc.).

**Risks**: Param name mismatch; mitigated by inspector warnings.

**Acceptance**:
- Changing a slicer updates all widgets that support the param; results are RLS‑consistent.

---

## 3) Advanced Chart Gallery (22+ types)

**Why**: Users asked for more MSBI‑like visuals.

**Types**: table, line, area, bar, stacked bar, 100% stacked bar, column, stacked column, 100% stacked column, pie, donut, scatter, bubble, histogram, heatmap, treemap, waterfall, gauge, KPI card, pivot grid, funnel, word cloud (plugin).

**Config Model (LayoutJson)**:
```json
{{
  "engine": "echarts",
  "type": "bar",
  "mappings": {{ "x": "DocDate", "y": ["DocTotal"], "series": "BranchCode" }},
  "agg": "sum",
  "format": {{ "y": "currency INR" }},
  "options": {{ "stack": true, "smooth": false }}
}}
```

**Validation**:
- Ensure required fields are present for type; default `agg` for measures; infer time axis.

**Acceptance**:
- Gallery shows all listed types; invalid configs surface readable errors.

---

## 4) Drillthrough & Cross‑Filtering

**Why**: Natural analysis flow: click → investigate details.

**UX**:
- Right‑click a point/row → **Drillthrough** to a target report (e.g., Sales Register) with auto‑filled params from the clicked datum.
- **Cross‑filter**: selecting a series filters sibling widgets (optional per dashboard).

**API/DB**:
- `cfg.ReportLink` (sourceReportId, targetReportId, paramMapJson, mode [drill|cross]).
- API resolves `paramMapJson` (e.g., `{{ "GSTIN":"GSTIN", "BranchCode":"BranchCode", "FromDate":"DocDate","ToDate":"DocDate" }}`).

**Security**:
- Target report RBAC/RLS still apply; unauthorized targets are hidden.

**Acceptance**:
- Drill preserves RLS; links honor param maps; cross‑filter toggle works.

---

## 5) Bookmarks & Personal Views

**Why**: Save a report/dashboard with current filters/slicers layout; share or keep private.

**UX**:
- “Save Bookmark” (name, visibility: private/shared link).
- “My Views” menu; shareable URL with GUID token for read‑only.

**API/DB**:
- `cfg.ViewPreset` (id, ownerId, reportOrDashboardId, type, stateJson, sharedToken, isPublic, createdAt).

**Security**:
- Shared link is read‑only; RBAC/RLS applied at render time.

**Acceptance**:
- Create, load, share, revoke bookmark; RLS honored.

---

## 6) PDF/PNG Export

**Why**: Deliverables for management & audit trails.

**Approach**:
- Server‑side headless render (Chromium) for report or dashboard to PDF/PNG.
- Endpoint: `POST /api/reports/{{id}}/export?fmt=pdf|png` and `POST /api/dashboards/{{id}}/export?fmt=pdf|png`.

**Dependencies**:
- Chromium runner (PuppeteerSharp or Playwright for .NET 4.5 compatible wrapper; if not, host a Node sidecar CLI).

**Risks**:
- Font/scale rendering parity; mitigate with export CSS and tests.

**Acceptance**:
- Exports are faithful; large dashboards paginate or scroll‑shot consistently.

---

## 7) Result Caching

**Why**: Heavy reports repeatedly run with same params/roles.

**Design**:
- Cache key = `ProcName + ParamsJson + UserRoles`.
- TTL per report (`cfg.ReportDef.CacheSeconds`).
- Store in memory for single node; optional **Redis** for multi‑node.

**DB**:
- `cfg.ReportDef` (+) `CacheSeconds INT NULL`.
- (Optional) `log.CacheStats` (key, hits, misses, lastHitAt).

**Acceptance**:
- Within TTL, subsequent runs hit cache (faster); audit logs show `IsCached=1`.

---

## 8) Multi‑Tenant Awareness

**Why**: CRAON Nexus may serve multiple companies/clients in one deployment.

**DB changes**:
- Add `TenantId` to `cfg.Dataset`, `cfg.ReportDef`, `cfg.Dashboard`, `cfg.SlicerDef`, `cfg.ViewPreset` (nullable = global).

**API**:
- Header `X-Tenant` or user claim → enforced filter on metadata and run context.
- Studio header switcher (if user has >1 tenant).

**Security**:
- Tenants are hard‑scoped; cross‑tenant visibility blocked.

**Acceptance**:
- Switching tenant changes catalog; runs route to tenant‑specific datasets.

---

## 9) Stronger RLS (Contract Checks + Test Harness)

**Why**: Prevent bypass via “forgotten” params.

**Contract**:
- For reports flagged `RequiresRLS=1`, API checks that SP signature includes `@UserRoles` and (if configured) **coerces** slicer params into SP params (`@GSTIN`, `@BranchCode`) before execution.
- If missing, **fail closed** with a clear error.

**DB**:
- `cfg.ReportDef` (+) `RequiresRLS BIT DEFAULT 0`, `RequiredParamsCsv NVARCHAR(400) NULL`.

**Test Harness**:
- `POST /api/admin/rls-test` with test user role sets → returns row counts & sample rows per role.

**Acceptance**:
- A report marked `RequiresRLS=1` fails if proc lacks params; passes after fix.

---

## 10) Audit & Observability

**Why**: Operability, troubleshooting, and usage insights.

**DB**:
- `log.ReportRun` (+) `IsCached BIT`, `ServerNode NVARCHAR(100)`, `RowCount INT`, `WarnJson NVARCHAR(MAX)`.

**API**:
- `/api/health` (DB ping, versions), `/api/metrics` (basic counters), `/api/logs/recent` (admin).

**Acceptance**:
- Health returns OK; metrics increment; slow run warning appears in `WarnJson` (> N ms).

---

## 11) White‑Label & Theming

**Why**: Client‑ready branding.

**Studio**:
- Theme tokens (colors, fonts, radius) + logo upload.
- Per‑tenant theme applied at login.

**DB**:
- `cfg.Theme` (tenantId, tokensJson, logoUrl).

**Acceptance**:
- Tenant A and B show different logos and brand colors without code changes.

---

## 12) Data Masking & PII

**Why**: Compliance & least‑privilege viewing.

**Policy**:
- Define **mask rules**: `ColumnName`, `MaskType` (full, partial, hash), `RolesAllowedToSeeRaw`.
- Applied in API post‑processing unless SP handles it.

**DB**:
- `cfg.DataMask` (reportId or datasetId, columnName, maskType, rolesCsv).

**Acceptance**:
- Users without privileged roles see masked values; admin sees raw.

---

## 13) Minimal DDL Patchset

```sql
-- Dashboards
ALTER TABLE cfg.Dashboard
  ADD OwnerId NVARCHAR(256) NULL,
      TenantId INT NULL,
      IsDraft BIT NOT NULL DEFAULT 0,
      Version INT NOT NULL DEFAULT 1,
      PublishedAt DATETIME NULL,
      Tags NVARCHAR(400) NULL;

CREATE TABLE cfg.Dashboard_History(
  HistoryId INT IDENTITY PRIMARY KEY,
  DashboardId INT NOT NULL,
  Version INT NOT NULL,
  LayoutJson NVARCHAR(MAX) NOT NULL,
  EditedBy NVARCHAR(256) NOT NULL,
  EditedAt DATETIME NOT NULL DEFAULT GETDATE(),
  Notes NVARCHAR(400) NULL
);

-- Slicers
CREATE TABLE cfg.SlicerDef(
  SlicerId INT IDENTITY PRIMARY KEY,
  Name NVARCHAR(200) NOT NULL,
  ParamName NVARCHAR(200) NOT NULL,
  Type NVARCHAR(50) NOT NULL, -- dateRange, single, multi, search
  SourceQuery NVARCHAR(MAX) NULL,
  DefaultJson NVARCHAR(MAX) NULL,
  TenantId INT NULL
);

CREATE TABLE cfg.Dashboard_Slicer(
  DashboardId INT NOT NULL,
  SlicerId INT NOT NULL,
  Scope NVARCHAR(200) NOT NULL, -- 'global' or JSON of widget ids
  [Order] INT NOT NULL DEFAULT 0,
  PRIMARY KEY(DashboardId, SlicerId)
);

-- Views & Bookmarks
CREATE TABLE cfg.ViewPreset(
  ViewId INT IDENTITY PRIMARY KEY,
  OwnerId NVARCHAR(256) NOT NULL,
  Type NVARCHAR(20) NOT NULL, -- 'report' | 'dashboard'
  TargetId INT NOT NULL,
  StateJson NVARCHAR(MAX) NOT NULL,
  IsPublic BIT NOT NULL DEFAULT 0,
  SharedToken UNIQUEIDENTIFIER NULL,
  CreatedAt DATETIME NOT NULL DEFAULT GETDATE()
);

-- ReportDef extensions
ALTER TABLE cfg.ReportDef
  ADD CacheSeconds INT NULL,
      RequiresRLS BIT NOT NULL DEFAULT 0,
      RequiredParamsCsv NVARCHAR(400) NULL,
      TenantId INT NULL,
      Version INT NOT NULL DEFAULT 1,
      IsDraft BIT NOT NULL DEFAULT 0;

-- Theming
CREATE TABLE cfg.Theme(
  TenantId INT PRIMARY KEY,
  TokensJson NVARCHAR(MAX) NOT NULL,
  LogoUrl NVARCHAR(400) NULL
);

-- Data masking
CREATE TABLE cfg.DataMask(
  MaskId INT IDENTITY PRIMARY KEY,
  TargetType NVARCHAR(20) NOT NULL, -- 'dataset' | 'report'
  TargetId INT NOT NULL,
  ColumnName NVARCHAR(200) NOT NULL,
  MaskType NVARCHAR(20) NOT NULL, -- 'full' | 'partial' | 'hash'
  RolesCsv NVARCHAR(400) NULL
);

-- Audit extensions
ALTER TABLE log.ReportRun
  ADD IsCached BIT NOT NULL DEFAULT 0,
      ServerNode NVARCHAR(100) NULL,
      RowCount INT NULL,
      WarnJson NVARCHAR(MAX) NULL;
```

---

## 14) API Additions (Contracts)

- **Dashboards**
  - `POST /api/dashboards` → `{ title, tags, tenantId }`
  - `PUT /api/dashboards/{{id}}` → `{ layoutJson, notes }`
  - `POST /api/dashboards/{{id}}/publish`
  - `POST /api/dashboards/{{id}}/revert?toVersion=x`

- **Slicers**
  - `GET /api/slicers` → list
  - `POST /api/slicers` → create/update
  - `POST /api/dashboards/{{id}}/slicers` → attach to dashboard

- **Links & Drillthrough**
  - `POST /api/report-links` → define `paramMapJson`

- **Views/Bookmarks**
  - `POST /api/views` / `GET /api/views?mine=true`

- **Export**
  - `POST /api/reports/{{id}}/export?fmt=pdf|png`
  - `POST /api/dashboards/{{id}}/export?fmt=pdf|png`

- **Admin/Health**
  - `GET /api/health`, `GET /api/metrics`, `POST /api/admin/rls-test`

All endpoints respect **RBAC**, **Tenant**, and inject **RLS** params when present.

---

## 15) Studio Work (React Task List)

1. Builder: Save/Publish/Revert + history viewer.
2. Slicers Bar with presets; per‑widget local filter panel.
3. Chart Gallery UI (22+ types) with config validator & quick templates.
4. Drillthrough menu + cross‑filter opt‑in per dashboard.
5. Bookmarks: save/load/share; “My Views” drawer.
6. Export modals for PDF/PNG.
7. Tenant switcher & themed shell; brand token loader.
8. Personalization: column chooser, number/date formats, currency.
9. Error toasts with actionable hints (param mismatch, RLS blocks, etc.).

---

## 16) Migration & Rollout Plan

1. **DB patch** (Section 13) on lower env → smoke test → prod.
2. Run **seed updater** to initialize default slicers (From/To Date, GSTIN, Branch).
3. Migrate existing dashboards into `Version=1`, `IsDraft=0` with **OwnerId=admin**.
4. Configure **Theme** rows per tenant.
5. Enable **PDF export** service (Chromium/sidecar) in the API host.
6. Optional: enable **Redis** and set `CacheSeconds` for heavy reports.
7. Verify **RLS contract** on critical reports (flip `RequiresRLS=1`).

---

## 17) Acceptance Tests (v4.5)

- Create & publish a dashboard; history shows versions; revert works.
- Global date slicer narrows results across 2 widgets; per‑widget filter overrides locally.
- Drillthrough from HSN chart to Sales Register with date & HSN auto‑passed.
- Save a **personal bookmark**; open via shared link (read‑only, RLS honored).
- Export dashboard to **PDF**; pagination/scale correct.
- Heavy report hits **cache** within TTL; `IsCached=1` in audit.
- Switch **Tenant**; catalog changes appropriately.
- A report with `RequiresRLS=1` fails closed until SP signature is corrected.
- Theming applies per tenant; logos differ.

---

## 18) Risks & Mitigations

- **.NET 4.5 PDF rendering**: Use sidecar Node/Chromium if Playwright wrapper compatibility is limited.
- **State bloat** (history, bookmarks): add retention policy.
- **Cross‑filter complexity**: keep opt‑in & limit to compatible chart types initially.
- **Cache staleness**: keep short TTLs; invalidate on publish changes.

---

## 19) Out‑of‑Scope (Keep v4.5 lean)

- No scheduler/email subscriptions (can be v4.6; scriptable via Task Scheduler hitting export API).
- No GST APIs or data ingestion (separate project).
- No semantic model/DAX; SP‑driven only.

---

## 20) Go/No‑Go Checklist

- [ ] DB patched & seeded; health OK
- [ ] Auth/OIDC configured; roles mapped
- [ ] Tenants set; themes applied
- [ ] Critical reports marked `RequiresRLS=1`
- [ ] PDF export validated on 3 dashboards
- [ ] Cache enabled for 2 heavy reports
- [ ] Builder save/publish tested by 2 users
- [ ] Drillthrough tested across 2 paths
- [ ] Bookmarks tested (private & shared)
- [ ] Acceptance tests in §17 all green

---

**Conclusion**: The above plan cleanly extends v4.4 to a **production‑grade v4.5** without scope creep into ingestion or GST APIs. It focuses on UX (slicers, drillthrough, bookmarks), operability (export, caching, audit), governance (tenant, RLS contracts), and brand readiness (white‑label). Implementation can begin immediately following the DB patchset.
