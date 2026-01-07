# CRAON Nexus Reports — Phase 3 & Sprint D Execution Brief
**Date:** 2026-01-07 14:38 IST  
**Owner:** CRAON Solutions (Chinmay)  
**Scope:** Turn “Paste SQL/SP → Params → Visualize → Save/Pin/Export” into a full BI workflow with Live Dashboards + Folders

---

## What We’re Building (Phase 3)
1) **Ad‑hoc SQL Dataset Creation (“Paste SQL”)**  
   - Developers/Admins can paste a SQL `SELECT` with `@params`, auto‑detect parameters, preview, and save as reusable datasets.  
   - Key endpoints and validation rules defined (SELECT‑only, param inference, RBAC).

2) **Unified Report Builder Wizard**  
   - Single flow: Select Dataset → Fill Params → Choose Visual & Map Fields → Save → (Optional) Pin to Dashboard → Export CSV/XLSX.

3) **Live Dashboard Tiles**  
   - Dashboards show real charts/KPIs (not just names). Global slicers (Date, Branch, GSTIN). “Refresh All” re‑executes tiles.

4) **Folder Organization System**  
   - Hierarchical folders for reports, with permissions, breadcrumbs, search, and move/drag support.

---

## Where We Are (Phase 2B → Phase 3)
- **Phase 2B (Enterprise) = Complete**: SP datasets with params, pagination/sorting, CSV/XLSX export, prebuilt slicers, RBAC/RLS patterns, server‑side persistence. API@4000 / Studio@5174. GitHub‑ready.  
- **Phase 3 = Ready for Implementation**: Sprint plan, API/Frontend structures, and acceptance criteria are defined.

---

## Sprint D (Live Dashboards & Folders) – Acceptance Criteria (Ready)
- **Live Dashboard Tiles**
  - Dashboard displays actual visualizations (bar/line/pie/donut/table).
  - Global slicers at dashboard level; “Refresh All” re‑runs tiles.
  - Tile menu: Edit / Remove / Refresh / Export; “Last Updated” timestamp; click title opens full report.
- **Folder Organization**
  - Folder tree with expand/collapse; nested folders.
  - Create folder (name/description/color); report cards show folder badge.
  - Move report to folder (context menu / drag); search across folders; breadcrumb nav.
  - Folder permissions restrict access by role.

**Updated API (highlights):**
```
/api/
├─ dashboards/  (GET list, GET :id, GET :id/data, POST, PUT :id, DELETE :id, /widgets/*)
├─ folders/     (GET tree, GET :id, GET :id/reports, POST, PUT :id, DELETE :id)
└─ meta/        (GET /branches, GET /gstins)
```

**Updated Frontend (highlights):**
```
src/pages: Dashboards.tsx (live tiles), DashboardView.tsx
src/components: DashboardTile.tsx, DashboardSlicers.tsx, FolderTree.tsx, FolderCreateModal.tsx
```

---

## Sprint A & B (Context for completeness)
**Sprint A: Ad‑hoc SQL**
- Endpoints: `POST /api/datasets/sql`, `POST /api/datasets/:id/preview`, `GET /api/datasets/:id`  
- SQL Validator (SELECT‑only), Parameter Parser (`@Token` → type inference), RBAC (Admin/Dev only).  
- Frontend page: `CreateDatasetSQL.tsx` with Monaco/CodeMirror editor, “Detect Parameters”, Preview, Save.

**Sprint B: Unified Report Builder**
- Steps: Dataset→Params→Visual→Save/Pin→Export; state persisted; validations; URL bookmarkable.  
- Save → `/api/reports/saved`; Pin → `/api/dashboards + /widgets`.

---

## Timeline (Phase 3)
- **Sprint D (Weeks 10‑12):** Folder CRUD APIs + Folder UI + Live Dashboard tiles + Global slicers + Integration tests.  
- **Deliverable:** Phase 3 complete with dashboard enhancements and folder management.

---

## Definition of Done (DoD)
- All APIs implemented with RBAC & validation.  
- Studio pages/components wired to live API; “Refresh All” executes tiles with slicers.  
- Folders: CRUD + permissions + move/drag; breadcrumbs + search.  
- Exports (CSV/XLSX) work from tiles and report view.  
- Pagination/sorting preserved.  
- Smoke tests pass; docs updated.

---

## Risks & Mitigations
- **Data scale:** Start with server‑side pagination/sorting; test on 100k+ row equivalents.  
- **Auth:** Replace demo header with JWT/OIDC during production migration.  
- **DB:** Move from in‑memory/sql.js to SQL Server/PostgreSQL for production.

---

## Immediate Next Actions
1. Implement `/api/dashboards/:id/data` for one‑shot tile aggregation and caching.  
2. Create `DashboardTile.tsx` + `DashboardSlicers.tsx` and wire to meta endpoints.  
3. Implement Folder schema + `/api/folders` CRUD; integrate FolderTree + move report UX.  
4. Update Report save/Pin flows to include folder selection and dashboard linking.  
5. Add tests for RBAC on folders/dashboards and tile export.

---

## Appendix – Component & Endpoint Inventory
**API**
- Datasets: `GET /api/datasets`, `POST /api/datasets/sql`, `POST /api/datasets/:id/preview`, `GET /api/datasets/:id`, `DELETE /api/datasets/:id`
- Reports: `GET/POST/PUT/DELETE /api/reports/saved`, `POST /api/reports/:proc/export`
- Dashboards: `GET/POST/PUT/DELETE /api/dashboards`, `GET /api/dashboards/:id`, `GET /api/dashboards/:id/data`, `/widgets/*`
- Folders: `GET/POST/PUT/DELETE /api/folders`, `GET /api/folders/:id/reports`
- Meta: `GET /api/meta/branches`, `GET /api/meta/gstins`

**Studio**
- Pages: `Datasets.tsx`, `CreateDatasetSQL.tsx`, `CreateDatasetSP.tsx`, `ReportBuilderWizard.tsx`, `Dashboards.tsx`, `DashboardView.tsx`
- Components: `SQLEditor.tsx`, `ParameterDetector.tsx`, `ChartTypeSelector.tsx`, `FieldMapper.tsx`, `FormatBuilder.tsx`, `DashboardTile.tsx`, `DashboardSlicers.tsx`, `FolderTree.tsx`, `FolderCreateModal.tsx`, `ParamForm.tsx`, `SlicerDateRange.tsx`, `SlicerBranch.tsx`, `SlicerGSTIN.tsx`

---

**This brief consolidates the latest Sprint D document and the Phase 3 Implementation Plan into a single execution guide.**
