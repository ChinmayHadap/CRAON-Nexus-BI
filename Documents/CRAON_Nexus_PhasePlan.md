
# CRAON Nexus — Full Phase Plan
**Date:** January 05, 2026  
**Scope:** Database-agnostic analytics platform (SQL Server & SAP HANA) with pipeline (`raw → stg → core → mart → rpt`), metadata-driven Report/Dashboard Builder, and React UI with login.

---

## Table of Contents
1. Vision & Success Criteria
2. Architecture Summary
3. Environments & Config
4. Phase Plan (Start → Finish)
5. Cross-Cutting Concerns (Security, DQ, Observability, Performance)
6. Release Management & Go‑Live
7. Risks & Mitigations
8. Backlog (Post‑launch Enhancements)

---

## 1) Vision & Success Criteria
**Vision:** Ship *CRAON Nexus*, a vendor‑neutral, pipeline‑first reporting platform that allows new reports/dashboards to be created by configuration (not code) using stored‑procedure contracts under `rpt`.

**Success Criteria**
- Report Builder can register any `rpt.sp_*` and render it as a table or chart without code changes.
- Nightly pipeline completes with green checks, row counts, and reconciled totals.
- GST exports (GSTR‑1 B2B initial) pass schema checks and match source totals.
- The same React/API works against **SQL Server** or **SAP HANA** by changing connection strings.
- P95 report runtime ≤ 3s on Phase‑1 datasets (with caches for heavy reports).

---

## 2) Architecture Summary
- **Warehouse (NEXUS_DW):** Schemas `raw, stg, core, mart, rpt, cfg, etl`.
- **ETL:** Stored‑proc based loads with watermarks; SQL Agent (MSSQL) / Tasks (HANA).
- **Contracts:** `rpt` stored procedures/views with standard parameters (`@CompanyCode`, `@FromDate`, `@ToDate` or `@AsOfDate`).
- **API:** Web API 2 — Auth, Builder (admin), Reports (runtime/export), DB‑agnostic via `DbProviderFactories`.
- **UI:** React (Nexus Studio) — Login, Builder (ProcPicker → ParamEditor → VizSelector → FieldMapper), Viewer (Catalog → Runner with grid/Chart.js).
- **Security:** Cookie auth; roles `Admin`, `ReportUser`. DB login grants `EXEC` on `rpt.*`, `SELECT` on `cfg.*` only.

---

## 3) Environments & Config
| Env | DB | Auth | Notes |
|---|---|---|---|
| **Dev** | SQL Server local or instance | Stub login (admin/admin) initially; then Identity 2 | Fast iteration |
| **Test** | SQL Server (full sample dataset) | Identity 2 + roles | Load/perf tests; export validation |
| **Prod** | SQL Server **or** HANA | Identity 2 + roles, HTTPS | WAF/IP restrictions optional |

**Switch DB vendor:** Change `providerName` + connection string in `api/web.config`. HANA scripts keep same object names.

---

## 4) Phase Plan (Start → Finish)

### Phase 0 — Inception & Project Setup
**Objective:** Name, repos, baseline structure, and decision to start on SQL Server first.
**Deliverables:**
- Repos: `craon-nexus-core`, `craon-nexus-api`, `craon-nexus-studio`, `craon-nexus-etl`.
- Starter Pack imported (DDL, API, Studio).
- CI build (optional) + publish profiles.
**Acceptance:**
- All projects compile; API runs locally; Studio builds and serves under `/app`.

---

### Phase 1 — Warehouse Foundations (SQL Server)
**Objective:** Create schemas and shared infra for ETL and metadata.
**Deliverables:**
- `01_schemas.sql`, `10_etl_logging.sql`, `50_cfg_metadata.sql` executed.
- DB roles & grants: app user with `EXEC` on `rpt.*`, `SELECT` on `cfg.*`.
**Tasks:**
- Create **NEXUS_DW**; run DDL in order.
- Seed minimal `cfg` rows for a test dataset if desired.
**Acceptance:**
- `etl.*` tables write/read; can start/complete a dummy run; security verified.

---

### Phase 2 — Pipeline MVP (Sales)
**Objective:** Build first end‑to‑end slice using AR Invoices (header/lines).
**Deliverables:**
- `raw` loaders (incremental by UpdateDate) for OINV/INV1 (or equivalent on HANA source).
- `stg.invoice_header`, `stg.invoice_lines` (typed, deduped).
- `core.dim_partner`, `core.dim_item`, `core.fact_invoice_line`.
- `mart.sales_daily` + `rpt.sales_register_v`, `rpt.sp_sales_register`.
**Acceptance:**
- Nightly job: raw→stg→core→mart completes; Sales Register returns correct totals and rows.

---

### Phase 3 — Nexus Studio & Runtime (React + API) with Login
**Objective:** Admin Builder and User Viewer online with authentication.
**Deliverables:**
- **Auth:** login/logout endpoints; cookie auth; roles (Admin, ReportUser).
- **Builder:** `GET /api/builder/procs`, `POST /api/builder/datasets`, `PUT /datasets/{id}/params`, `POST /reports`.
- **Viewer:** `POST /api/reports/{proc}/run`, CSV export endpoint (basic).
- **React:** LoginPage, ProcPicker, ParamEditor (UI types + defaults), VizSelector (table/bar/line/pie), FieldMapper, ReportRunner + TableRenderer/Chart.js.
**Acceptance:**
- Admin registers `rpt.sp_sales_register`, maps params & chart, saves report; ReportUser runs it from Catalog.

---

### Phase 4 — Inventory & Finance Essentials
**Objective:** Extend pipeline to inventory movements and finance aging/cash.
**Deliverables:**
- `core.fact_stock_movement` (from IBT1 or source equivalent) + `core.dim_whs`.
- Marts: `mart.stock_ledger_base` (view), **FIFO** placeholder: `mart.closing_stock_fifo` (impl next).
- RPT: `rpt.sp_stock_ledger`, `rpt.sp_inventory_aging`.
- Finance: `core.fact_journal_entry_line` (JDT1) → `mart.cash_flow_base` → `rpt.sp_cash_flow`.
- AR/AP: `mart.ar_aging_base`, `mart.ap_aging_base` → `rpt.sp_ar_aging`, `rpt.sp_ap_aging`.
**Acceptance:**
- Stock Ledger & AR/AP Aging return reconcilable totals; Cash Flow matches simple GL totals check.

---

### Phase 5 — FIFO Valuation & GST Core
**Objective:** Implement performant FIFO and first GST export.
**Deliverables:**
- FIFO algorithm on `core.fact_stock_movement` with per‑item/whs layers.
- Optional cache: `rpt.cache_fifo_daily` (refreshed nightly) used by `rpt.sp_fifo_valuation(@AsOfDate)`.
- GST marts: `mart.gstr1_base`; RPT: `rpt.sp_gstr1_b2b` + CSV/JSON export.
- 2B reconciliation summary: `mart.gstr2b_match` + `rpt.sp_gstr2b_summary` (input from portal Excel later).
**Acceptance:**
- FIFO totals tie with month‑end; GSTR‑1 B2B export validates against schema; 2B summary renders.

---

### Phase 6 — Observability, Data Quality & Performance
**Objective:** Production‑readiness.
**Deliverables:**
- ETL dashboard (web page or report) reading `etl.Run/RunDetail`.
- DQ checks: not‑null keys, duplicates, totals reconciliation scripts (fail‑fast with logging).
- Index review; materialized caches for heavy queries; parameter guards.
- SLOs: P95 ≤ 3s for Sales/AR/AP; FIFO via cache ≤ 3s for typical scope.
**Acceptance:**
- All DQ checks pass; ETL dashboard shows green runs; perf targets met on sample data size.

---

### Phase 7 — HANA Port & Parity
**Objective:** Make the platform run on HANA with same contracts.
**Deliverables:**
- `ddl/hana` scripts implemented: schemas, core model, marts, `rpt` SQLScript procs.
- API config switched to `Sap.Data.Hana`; Studio unchanged.
- Parity tests: Sales Register, AR/AP Aging, FIFO (if required on HANA), GSTR‑1 B2B.
**Acceptance:**
- Report outputs identical in columns and semantics across MSSQL vs HANA on sample datasets.

---

### Phase 8 — Docs, Packaging & Release
**Objective:** Ship with clear docs and repeatable install.
**Deliverables:**
- Installation guide (DB, API, Studio), upgrade notes, security checklist.
- Sample data loader (optional) to demo key reports.
- Version tags; changelog; backup/restore instructions; rollback plan.
**Acceptance:**
- New environment can be provisioned end‑to‑end with the docs; smoke tests pass.

---

## 5) Cross‑Cutting Concerns

### Security
- **DB:** App login: `EXEC` on `rpt.*`, `SELECT` on `cfg.*`. No direct access to `core/mart/raw/stg`.
- **RLS:** Every `rpt` proc takes `@CompanyCode`; viewer injects it from session/claims.
- **Auth:** Cookie auth; move to Identity 2 user store before prod; HTTPS in prod.

### Data Quality (DQ)
- Not‑null and referential checks on dims & facts.
- Duplicate guards on `(CompanyCode, DocEntry, LineNum)`.
- Reconciliation: Sales totals vs GL; Inventory valuation vs GL.
- GST: schema validation for exports; date/decimal formatting rules (2 dp for currency).

### Observability
- `etl.Run/RunDetail` + dashboard; email/Teams alerts on failure.
- App: log report executions (ReportId, ms, rows); simple usage analytics.

### Performance
- Covering indexes on fact filters: `(CompanyCode, PostingDate)` etc.
- Pagination at SQL level (`OFFSET/FETCH` or `LIMIT/OFFSET`).
- Caches for heavy/snapshot use cases (`rpt.cache_*`).

---

## 6) Release Management & Go‑Live
- **Promotion flow:** Dev → Test (sample data) → Prod.
- **DB migration:** DDL scripts idempotent; keep version table (e.g., `cfg.SchemaVersion`).
- **Cutover checklist:**
  - Connection strings set; API health check OK.
  - First ETL run completes green.
  - Top 10 reports produce expected totals.
  - GST export validated.
  - Admin users/roles provisioned; backup taken.

---

## 7) Risks & Mitigations
| Risk | Impact | Mitigation |
|---|---|---|
| Long‑running reports | Poor UX | Add caches; pre‑aggregate marts; tune indexes |
| Source schema drift | Pipeline failure | Raw schema drift detector + alerts |
| Inconsistent tax mapping | Wrong GST | Centralize `dim_tax`; validation scripts |
| HANA SQL differences | Parity issues | Keep strict `rpt` contract; test pack on both vendors |
| Single‑person bandwidth | Slips | Phase priorities; automate tests; ship MVP then expand |

---

## 8) Backlog (Post‑launch Enhancements)
- Full GSTR‑1 suite (B2CS, B2CL, CDNR/UR, EXP, HSN, DOCS) + 2B detail.
- Collections dashboard (DSO, promise‑to‑pay); Supplier OTD/lead‑time.
- Production WIP valuation; MUV; Service SLA; Project WIP.
- SSO/OIDC; row‑level filters by branch/warehouse.
- Fine‑grained scheduling; multi‑tenant hosting mode.

---

### Phase‑1 Deliverable Checklist (Quick View)
- [ ] Schemas + `etl`/`cfg` infra
- [ ] Sales pipeline (raw→stg→core)
- [ ] `mart.sales_daily` + `rpt.sp_sales_register`
- [ ] Auth + Builder + Viewer
- [ ] ETL job schedule + dashboard

**End of Plan**
