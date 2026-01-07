# CRAON Nexus Reports — OneDoc v4.4.1 (BI UI Pass) — 2026-01-06

> **Scope (unchanged):** Reporting-only BI-style web app. SP-driven datasets, interactive Reports & Dashboards. No GST APIs/ETL in this project. Targets **SQL Server** (primary) with optional SAP **HANA** stubs.

---

## A) What changed from v4.4 → v4.4.1

**BI UI vocabulary and actions only** — no backend breaking changes.

- **Navigation**: *Datasets · Reports · Dashboards · Slicers*
- **Panels**: *Parameters*, *Slicers* (global bar + per-widget local in upcoming v4.5)
- **Primary actions**: *Generate* · *Save Report* · *Pin to Dashboard* · *Export* · *Refresh*
- **Copy tweaks** across Studio to reflect BI mental model (SSRS/Power BI style).
- **Behavior clarifications** (for users):
  - *Generate* = execute the SP with current parameters/slicers and render.
  - *Save Report* = store the visualization and default params for re-use.
  - Opening a Report re-executes the SP with **current** slicers/params (fresh data).
  - *Pin to Dashboard* adds the saved Report as a widget (resizable grid).
  - *Export* (v4.4) = CSV/XLSX data; (planned in v4.5) = PDF/PNG visuals.
- **Routes** (Studio): `/datasets`, `/reports`, `/dashboards`, `/slicers`.

---

## B) Architecture overview (reference)

**Front-end (Studio):** React + Vite.  
**API:** ASP.NET 4.5 Web API.  
**DB:** SQL Server schemas `cfg` (metadata), `log` (audit). Your reporting procs live in `rpt`.  
**Warehouse positioning:** If you have a DW, the app consumes only **`rpt`** (procs over marts).

---

## C) BI-oriented feature map

### Datasets
Register a stored procedure (one SP = one Dataset). The app auto-discovers parameters and stores defaults.  
**BI label:** *Datasets*

### Reports
Create a table or visualization bound to a Dataset. Configure **Chart Type**, **Mappings**, **Parameters** and **Slicers**.  
Actions: **Generate**, **Save Report**, **Pin to Dashboard**, **Export**, **Refresh**.  
**BI label:** *Reports*

### Dashboards
Arrange saved Reports as widgets. Resize, reorder, and view with shared slicers.  
**BI label:** *Dashboards*

### Slicers
Use Date/GSTIN/Branch/Company (and other) slicers to filter.  
- v4.4.1: date parameters are recognized if SP exposes `@FromDate/@ToDate`.  
- v4.5: global **Slicers Bar** + per-widget slicers (configurable scope).  
**BI label:** *Slicers*

---

## D) Key behaviours (clarified)

- **Generate** runs the SP with current params/slicers and renders the visual.  
- **Save Report** stores the visual config (chart/table + mappings) + default param values.  
- Opening a saved Report **always re-runs** the SP with *current* slicers/params → **fresh** results.  
- **Pin to Dashboard** adds that saved Report as a widget tile on a selected Dashboard.  
- **Export** in v4.4.1: CSV/XLSX data; PDF/PNG is part of the v4.5 export plan.  
- Optional **Caching** per report via `cfg.ReportDef.CacheSeconds` (still revalidates after TTL).

---

## E) Studio strings and routes (for developers)

- **Nav**: Datasets (`/datasets`), Reports (`/reports`), Dashboards (`/dashboards`), Slicers (`/slicers`)  
- **Buttons**: Generate, Save Report, Pin to Dashboard, Export, Refresh, Apply Slicers, Clear Slicers  
- **Panels**: Parameters, Slicers, Visualization, Chart Type, Mappings  
- **Common labels**: Dataset, Report, Dashboard, Slicer, From Date, To Date, GSTIN, Branch, Company

> See the attached `studio_i18n_en_v4_4_1.json` for a drop-in i18n file with these strings.

---

## F) Acceptance checks for BI UI pass

- Sidebar shows **Datasets/Reports/Dashboards/Slicers**.  
- Reports page uses **Generate/Save Report/Pin to Dashboard/Export/Refresh** copy.  
- “Parameters” and “Slicers” panels visible where applicable.  
- Running **Generate** on a saved Report re-executes the SP (data changes with slicers).  
- Export yields CSV/XLSX in v4.4.1 (PDF/PNG available after v4.5 upgrade).

---

## G) No backend changes required

- API endpoints remain unchanged.  
- Database schemas unchanged.  
- Only Studio UI strings & route labels are updated to BI vocabulary.

---

## H) Quick instructions to merge

1. Replace Studio UI strings with the keys/values from `studio_i18n_en_v4_4_1.json`.  
2. Verify sidebar/menu labels and route titles.  
3. Rebuild Studio (`npm run build`) and redeploy static assets.  
4. Run acceptance checks (Section F).

---

## I) Looking ahead (ties into v4.5 spec, optional)

- Global **Slicers Bar**, dashboard **Save/Publish**, **Drillthrough**, **Bookmarks**, **PDF/PNG Export**.  
- All remain compatible with the BI UI vocabulary introduced in v4.4.1.

