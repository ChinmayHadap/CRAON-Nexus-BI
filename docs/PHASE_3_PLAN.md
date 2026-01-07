# CRAON Nexus Reports - Phase 3 Implementation Plan

**Version:** 1.0  
**Date:** January 7, 2026  
**Status:** Planning  
**Prerequisites:** Phase 2B Complete & Verified ✅

---

## Executive Summary

Phase 3 completes the original vision of CRAON Nexus Reports by implementing four major features:

1. **Ad-hoc SQL Dataset Creation** - "Paste SQL" UI for developers/admins
2. **Unified Report Builder Wizard** - Single-page workflow for creating reports
3. **Live Dashboard Tiles** - Show actual visualizations on dashboards (not just names)
4. **Folder Organization System** - Hierarchical folder structure for managing reports

**Timeline:** 3-4 Sprints (9-12 weeks)  
**Complexity:** Medium-High  
**Risk:** Low (core infrastructure already proven)

---

## Phase 2B Completion Status

### ✅ What's Working (Verified 2026-01-07)

- [x] SP-driven datasets with parameter UI
- [x] Report execution with pagination/sorting
- [x] CSV/XLSX export
- [x] Prebuilt slicers (Date/Branch/GSTIN)
- [x] Dashboard creation, save, refresh
- [x] RBAC & RLS patterns
- [x] Server-side persistence (JSON-based)
- [x] API on port 4000, Studio on port 5174
- [x] GitHub-ready (.gitignore, LICENSE, README, docs)

**Evidence:** See `docs/final_canonicalization_proof.md`

---

## Phase 3 Goals

### Primary Objectives

1. **Enable Ad-hoc SQL Dataset Creation**
   - Users can paste raw SQL queries
   - System infers parameters automatically
   - Preview and save as reusable datasets

2. **Unify Report Builder Experience**
   - Single-page wizard: Dataset → Params → Visual → Save/Pin
   - Streamlined UX with clear step progression
   - Consistent BI vocabulary throughout

### Secondary Objectives

3. **Live Dashboard Tiles** - Dashboards display actual charts/KPIs, not just report names
4. **Folder Organization** - Hierarchical folder system for report management
5. **Expand Visual Library** (extend from current subset to 22+ chart types)
6. **Add Field Formatting** (number formats, date patterns, conditional colors)
7. **Production Hardening** (validation, error handling, performance optimization)

---

## Sprint A: Ad-hoc SQL Dataset Creation

**Duration:** 2-3 weeks  
**Focus:** Enable "Paste SQL" workflow

### Backend Tasks

#### API Endpoints

- [ ] `POST /api/datasets/sql` - Create SQL dataset
  - Accept: `{ name, description, sqlText, tags }`
  - Parse SQL for `@parameter` tokens
  - Infer parameter types (date, string, number)
  - Validate SQL (SELECT-only, no DDL/DML)
  - Store dataset metadata
  - Return: `{ id, name, params[], schema }`

- [ ] `POST /api/datasets/:id/preview` - Execute with parameters
  - Accept: `{ params: { fromDate, toDate, branch, gstin } }`
  - Run SQL with parameter substitution
  - Apply pagination/sorting (reuse existing logic)
  - Return: `{ rows[], meta: { total, page, pageSize } }`

- [ ] `GET /api/datasets/:id` - Retrieve dataset metadata
  - Return full dataset definition including SQL text

#### Validation & Security

- [ ] SQL Validator
  - Allowlist: `SELECT` statements only
  - Block: `INSERT`, `UPDATE`, `DELETE`, `DROP`, `CREATE`, `ALTER`
  - Schema restriction: require `FROM <allowedSchema>.*`
  - Implement SQL injection prevention

- [ ] Parameter Parser
  - Regex: `@(\w+)` to detect parameters
  - Type inference:
    - `FromDate`/`ToDate`/`Date` → `date`
    - `Branch`/`BranchCode` → `string` (dropdown from `/api/meta/branches`)
    - `GSTIN` → `string` (dropdown from `/api/meta/gstins`)
    - Default → `string`

- [ ] RBAC for Ad-hoc SQL
  - Restrict to users with "Admin" or "Developer" role
  - Finance/Management/Branch users: SP datasets only

#### Data Persistence

- [ ] Extend JSON storage or SQLite schema
  ```sql
  CREATE TABLE datasets (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL, -- 'sp' or 'sql'
    sql_text TEXT,
    sp_name TEXT,
    params TEXT, -- JSON
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
  ```

### Frontend Tasks

#### New Page: Paste SQL Dataset

- [ ] Create `src/pages/CreateDatasetSQL.tsx`
  - SQL Editor component (Monaco or CodeMirror)
  - Syntax highlighting for SQL
  - Line numbers, auto-indent
  - Sample query template pre-filled

- [ ] Parameter Inference UI
  - Parse button: "Detect Parameters"
  - Display inferred parameters in table:
    - Parameter name
    - Inferred type (editable dropdown)
    - Required (checkbox)
    - Default value (input)
  - Edit capabilities before saving

- [ ] Preview Functionality
  - "Preview" button
  - Parameter form (reuse existing `ParamForm` component)
  - Results table (reuse existing table with pagination)
  - Top 100 rows initially

- [ ] Save Dataset
  - Form fields: Name, Description, Tags
  - Validate: name required, SQL not empty
  - POST to `/api/datasets/sql`
  - Redirect to datasets list on success

#### UI Components

- [ ] `SQLEditor.tsx` - Wrapper for Monaco/CodeMirror
  ```typescript
  interface SQLEditorProps {
    value: string;
    onChange: (value: string) => void;
    height?: string;
  }
  ```

- [ ] `ParameterDetector.tsx` - Display/edit inferred params
  ```typescript
  interface Parameter {
    name: string;
    type: 'string' | 'number' | 'date';
    required: boolean;
    defaultValue?: any;
    source?: string; // e.g., 'meta/branches'
  }
  ```

#### Integration

- [ ] Add "New Dataset → Paste SQL" to navigation
- [ ] Wire to API endpoints
- [ ] Handle loading/error states
- [ ] Success message: "Dataset created successfully"

---

## Sprint B: Unified Report Builder Wizard

**Duration:** 2-3 weeks  
**Focus:** Streamline report creation workflow

### Frontend Tasks

#### Unified Report Builder Page

- [ ] Create `src/pages/ReportBuilderWizard.tsx`
  - Single-page with step progression UI
  - Progress indicator: Step 1/2/3 or Step 1 → 2 → 3
  - Next/Previous/Save buttons

#### Step 1: Dataset & Parameters

- [ ] Dataset Selector
  - Dropdown: list all available datasets
  - Show: name, type (SP/SQL), description
  - Filter by type (optional)

- [ ] Parameter Form
  - Auto-generate based on dataset.params[]
  - Reuse existing slicer components:
    - `SlicerDateRange` for date params
    - Dropdown for branch/GSTIN (from meta endpoints)
    - Text input for string params
    - Number input for numeric params

- [ ] Preview/Run
  - "Run Preview" button
  - Display results in table below
  - Show pagination controls
  - Display row count

#### Step 2: Visualization

- [ ] Chart Type Selector
  - Grid of chart icons: Table, Bar, Line, Pie, Donut, Area
  - Click to select (highlight selected)

- [ ] Field Mapping (for charts)
  - X-axis: dropdown (select column)
  - Y-axis: dropdown (select numeric column)
  - Series/Group: dropdown (optional, for grouped charts)
  - Show preview of chart below

- [ ] Slicer Configuration
  - Toggle: "Enable Date Slicer"
  - Toggle: "Enable Branch Slicer"
  - Toggle: "Enable GSTIN Slicer"

#### Step 3: Save & Export

- [ ] Report Metadata
  - Report Name (input, required)
  - Description (textarea, optional)

- [ ] Save Options
  - "Save Report" button → POST `/api/reports/saved`
  - Success message with report ID

- [ ] Pin to Dashboard
  - "Pin to Dashboard" button (optional)
  - Dropdown: select existing dashboard or "Create New"
  - If "Create New": show name input
  - POST to `/api/dashboards` then `/api/dashboards/:id/widgets`

- [ ] Export Options (immediate)
  - "Export CSV" button
  - "Export XLSX" button
  - Trigger download with current data

#### Navigation & State

- [ ] Wizard State Management
  - Store: selectedDataset, params, chartType, mappings, slicers
  - Persist across steps
  - Validation: can't go to Step 2 without dataset/params
  - Validation: can't save without report name

- [ ] URL State (optional)
  - Reflect current step in URL: `/reports/builder?step=2`
  - Allow bookmark/sharing of in-progress reports

---

## Sprint C: Visual Library Expansion & Polish

**Duration:** 1-2 weeks  
**Focus:** Enhance visualizations and formatting

### Chart Types to Add

Current: Table, Bar, Line

- [ ] **Pie Chart** (using Chart.js)
- [ ] **Donut Chart**
- [ ] **Area Chart** (filled line chart)
- [ ] **Stacked Bar Chart**
- [ ] **Horizontal Bar Chart**
- [ ] **Scatter Plot**
- [ ] **KPI Card** (single number with trend indicator)

### Field Formatting

- [ ] Number Formats
  - Thousands separator: `#,##0`
  - Decimals: `#,##0.00`
  - Currency: `₹#,##0.00`
  - Percentage: `0.00%`

- [ ] Date Formats
  - Short: `DD-MM-YYYY`
  - Long: `DD MMM YYYY`
  - With time: `DD-MM-YYYY HH:mm`
  - ISO: `YYYY-MM-DD`

- [ ] Conditional Formatting
  - Color scales (red/yellow/green for values)
  - Thresholds: > 100000 = green, < 50000 = red
  - Data bars (inline progress bars)

### UI Enhancements

- [ ] Chart Customization Panel
  - Title (editable)
  - Legend position (top/bottom/left/right/none)
  - Axis labels
  - Colors (theme selector)

- [ ] Format Builder UI
  - Dropdown: "Select Format"
  - Preview: show formatted sample value
  - Apply to column

---

## Technical Architecture

### Data Flow

```
User → Studio UI → API → Database/SQL Engine → API → Studio UI
                    ↓
               Validation
               Parameter Substitution
               Pagination/Sorting
```

### API Structure (Extended)

```
/api/
├── datasets/
│   ├── GET /               # List all datasets
│   ├── GET /:id            # Get dataset details
│   ├── POST /sql           # Create SQL dataset
│   ├── POST /sp            # Create SP dataset
│   ├── POST /:id/preview   # Run with params (paginated)
│   └── DELETE /:id         # Delete dataset
├── reports/
│   ├── GET /saved          # List saved reports
│   ├── GET /saved/:id      # Get report details
│   ├── POST /saved         # Create report
│   ├── PUT /saved/:id      # Update report
│   ├── DELETE /saved/:id   # Delete report
│   └── POST /:proc/export  # Export (CSV/XLSX)
├── dashboards/
│   ├── GET /               # List dashboards
│   ├── POST /              # Create dashboard
│   ├── PUT /:id            # Update dashboard
│   ├── DELETE /:id         # Delete dashboard
│   └── /widgets/*          # Widget management
└── meta/
    ├── GET /branches       # Branch list
    └── GET /gstins         # GSTIN list
```

### Frontend Structure (Extended)

```
src/
├── pages/
│   ├── Datasets.tsx               # List all datasets
│   ├── CreateDatasetSQL.tsx       # NEW: Paste SQL
│   ├── CreateDatasetSP.tsx        # NEW: Select SP
│   ├── ReportBuilderWizard.tsx    # NEW: Unified wizard
│   ├── ReportBuilder.tsx          # EXISTING (to refactor)
│   └── Dashboards.tsx             # EXISTING
├── components/
│   ├── SQLEditor.tsx              # NEW: Monaco wrapper
│   ├── ParameterDetector.tsx      # NEW: Param inference UI
│   ├── ChartTypeSelector.tsx      # NEW: Visual picker
│   ├── FieldMapper.tsx            # NEW: X/Y/Series mapping
│   ├── FormatBuilder.tsx          # NEW: Number/date formats
│   ├── ParamForm.tsx              # EXISTING: Reuse
│   ├── SlicerDateRange.tsx        # EXISTING: Reuse
│   ├── SlicerBranch.tsx           # EXISTING: Reuse
│   └── SlicerGSTIN.tsx            # EXISTING: Reuse
└── lib/
    ├── sqlValidator.ts            # NEW: SQL validation
    └── parameterParser.ts         # NEW: @param detection
```

---

## Acceptance Criteria

### Sprint A (Ad-hoc SQL) ✅

- [ ] User can paste SQL query with `@params`
- [ ] Parameters are automatically detected and typed
- [ ] Preview shows first 100 rows with pagination
- [ ] Dataset can be saved with name/description
- [ ] Dataset appears in dataset list
- [ ] Only Admin/Developer roles can access Paste SQL
- [ ] SQL validation blocks DDL/DML statements
- [ ] Saved SQL dataset can be used in Report Builder

### Sprint B (Unified Wizard) ✅

- [ ] User can select dataset and fill parameters in Step 1
- [ ] Preview runs and shows data
- [ ] User can proceed to Step 2 and select chart type
- [ ] Field mapping (X/Y/Series) works for all chart types
- [ ] User can enable/disable slicers
- [ ] Step 3 allows saving report with name
- [ ] "Pin to Dashboard" creates widget successfully
- [ ] Saved report appears in Reports list
- [ ] Reopening report shows saved configuration

### Sprint C (Visuals & Formatting) ✅

- [ ] Pie, Donut, Area charts render correctly
- [ ] Number formats apply to columns (thousands, decimals)
- [ ] Date formats apply to columns
- [ ] KPI card shows single number with trend
- [ ] Chart customization panel allows title/legend/color changes
- [ ] Format preview shows correct sample output

---

## Risk Mitigation

### Technical Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| SQL Injection | High | Strict validator, parameterized queries, allowlist schemas |
| Performance (large datasets) | Medium | Keep pagination/sorting server-side, limit preview to 100 rows |
| Chart.js integration issues | Low | Use proven library version, test each chart type |
| State management complexity | Medium | Use React Context or Zustand for wizard state |

### Schedule Risks

| Risk | Impact | Mitigation |
|------|--------|------------|
| SQL validation complexity | Medium | Start simple (SELECT-only), iterate based on needs |
| Chart library learning curve | Low | Chart.js has good docs, examples available |
| UI/UX refinement | Medium | Prioritize core functionality, polish in later iterations |

---

## Success Metrics

### Functional Metrics

- [ ] 100% of existing Phase 2B features still work
- [ ] Ad-hoc SQL datasets can be created and used
- [ ] Unified wizard completes end-to-end report creation in < 2 min
- [ ] All chart types render without errors
- [ ] Number/date formatting applies correctly

### Performance Metrics

- [ ] SQL dataset preview < 2 seconds (for 100 rows)
- [ ] Report save < 1 second
- [ ] Chart rendering < 500ms
- [ ] Wizard navigation < 200ms per step

### Quality Metrics

- [ ] Zero SQL injection vulnerabilities
- [ ] 95%+ test coverage for new code
- [ ] All TypeScript strict mode errors resolved
- [ ] No console errors in production build

---

## Dependencies

### Libraries to Add

```json
{
  "dependencies": {
    "@monaco-editor/react": "^4.6.0",  // SQL editor
    "sql-formatter": "^15.0.0",         // SQL beautification
    "chart.js": "^4.4.0",               // Already included
    "react-chartjs-2": "^5.2.0"         // React wrapper
  }
}
```

### Optional Enhancements

- **Zustand** - State management for wizard (if needed)
- **React-Query** - Server state management (if caching needed)
- **Zod** - Runtime validation for API responses

---

## Testing Plan

### Unit Tests

- [ ] SQL validator (15+ test cases: valid/invalid SQL)
- [ ] Parameter parser (10+ test cases: date/string/number inference)
- [ ] API endpoints (CRUD for datasets, reports)

### Integration Tests

- [ ] End-to-end wizard flow (Playwright/Cypress)
- [ ] Dashboard creation with multiple widgets
- [ ] Export CSV/XLSX with various datasets

### Manual Testing

- [ ] Cross-browser testing (Chrome, Firefox, Edge)
- [ ] Mobile responsiveness (optional, low priority)
- [ ] RBAC: verify Admin-only SQL access
- [ ] RLS: verify branch isolation still works

---

## Documentation Tasks

- [ ] Update README.md with Phase 3 features
- [ ] Create "How to Create SQL Dataset" guide
- [ ] Create "How to Build Reports" guide
- [ ] Document SQL validation rules
- [ ] API endpoint documentation (OpenAPI/Swagger)
- [ ] Add Phase 3 to project_analysis.md

---

## Rollout Plan

### Phase 3.1 (Sprint A) - Ad-hoc SQL

**Week 1-2:**
- Backend: API endpoints for SQL datasets
- Frontend: Paste SQL page with editor

**Week 3:**
- SQL validation & security hardening
- Parameter parser & type inference
- Integration testing

**Deliverable:** Users can create SQL datasets

---

### Phase 3.2 (Sprint B) - Unified Wizard

**Week 4-5:**
- Frontend: Wizard page structure (3 steps)
- Step 1: Dataset & params integration
- Step 2: Chart type selector & field mapping

**Week 6:**
- Step 3: Save/Pin/Export
- Wizard state management
- End-to-end flow testing

**Deliverable:** Streamlined report creation UX

---

### Phase 3.3 (Sprint C) - Visuals & Polish

**Week 7:**
- Add Pie, Donut, Area charts
- Chart customization panel

**Week 8:**
- Number/date formatting
- KPI cards
- Conditional formatting (optional)

**Week 9:**
- Bug fixes & polish
- Documentation updates
- Performance optimization

**Deliverable:** Production-ready Phase 3 (Core Features)

---

### Phase 3.4 (Sprint D) - Live Dashboards & Folder System

**Week 10-11:**
- Backend: Folder CRUD APIs
- Frontend: Folder tree sidebar
- Dashboard tile rendering (live charts)

**Week 12:**
- Folder permissions, drag & drop
- Dashboard global slicers
- Integration testing

**Deliverable:** Complete Phase 3 with dashboard enhancements and folder management

---

## Post-Phase 3 Roadmap (Future)

### Phase 4 Candidates

1. **Scheduled Reports**
   - Cron-style scheduling
   - Email delivery (PDF/XLSX attachments)

2. **Advanced Filtering**
   - Multi-select dropdowns
   - Range sliders for numbers
   - Fuzzy search for text fields

3. **Dashboard Sharing**
   - Share link generation
   - Public/private toggle
   - Embed code for external sites

4. **Mobile Optimization**
   - Responsive grid layouts
   - Touch-friendly controls
   - PWA capabilities

5. **Real Database Migration**
   - Replace JSON/SQLite with PostgreSQL or SQL Server
   - Connection pooling
   - Query optimization

---

## Appendix

### Sample SQL Dataset (Template)

```sql
-- Sales Register Report
SELECT 
  DocDate,
  DocNum,
  CardName,
  GSTIN,
  BranchCode,
  DocTotal
FROM rpt.vw_SalesRegister
WHERE DocDate BETWEEN @FromDate AND @ToDate
  AND (@Branch IS NULL OR BranchCode = @Branch)
  AND (@GSTIN IS NULL OR GSTIN = @GSTIN)
ORDER BY DocDate DESC, DocNum DESC;
```

### Parameter Inference Examples

| SQL Token | Inferred Type | UI Component | Source |
|-----------|---------------|--------------|--------|
| `@FromDate` | `date` | Date picker | - |
| `@ToDate` | `date` | Date picker | - |
| `@Branch` | `string` | Dropdown | `/api/meta/branches` |
| `@GSTIN` | `string` | Dropdown | `/api/meta/gstins` |
| `@Amount` | `number` | Number input | - |
| `@CustomerName` | `string` | Text input | - |

---

**Plan Status:** Ready for Implementation  
**Next Action:** Sprint A Kickoff - Backend API development  
**Owner:** Development Team  
**Review Date:** 2026-01-14 (Weekly sprint reviews)
