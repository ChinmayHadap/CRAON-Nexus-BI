# CRAON Nexus Reports — KIRO Build Spec (v2, 2026-01-05)

**Goal:** A reports-only, metadata-driven app that renders **stored procedures** as tables, charts, KPIs, and dashboards with login/roles. No ETL, no GST API.

## Visual Catalog
Table, Pivot, KPI, Progress, Bullet, Line, Area, Spline, Bar/Column, Stacked/100%, Combo, Pie/Donut, Waterfall, Funnel, Treemap, Scatter, Bubble, Heatmap, Histogram, Box.

## Data Mappings
Alias SP outputs to required keys (category/value/series, x/y/size, etc.). See mapping table from spec.

## DB (cfg schema)
Dataset, DatasetParam, ReportDef(LayoutJson), ExecLog. DDL included in `ddl/metadata_mssql.sql`.

## API
- `/api/auth/*` login/logout (cookie)
- `/api/builder/procs` list SPs in allow-list schema (default `rpt`)
- `/api/builder/datasets` register dataset
- `/api/reports/{procName}/run` run SP with parameters (CompanyCode, FromDate, ToDate, BPCode?, Page, PageSize)

## React
- Login → Builder(ProcPicker, Param Editor, VizSelector, FieldMapper) → Viewer(ReportRunner)
- Visuals via **registry** with Chart.js & plugins (waterfall/treemap/matrix/box).

## Security
Roles: Admin, ReportUser. App login gets EXEC on allowed schema only.

## Performance
Timeout per dataset; server-streamed CSV for big exports; pagination.

## Tasks for KIRO
- Complete ParamEditor & FieldMapper
- Implement renderers & options (stack/100%, labels, formats)
- Add Export (CSV/Excel) route + UI
- Add ExecLog write on every run
- Optional: Catalog page, favorites, dashboard grid editor

**Finish.**
