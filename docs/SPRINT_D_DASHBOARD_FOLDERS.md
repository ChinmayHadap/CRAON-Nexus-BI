## Sprint D: Live Dashboard Tiles & Folder Organization

**Duration:** 3 weeks  
**Focus:** Dashboard visualization enhancements and report organization

### Part 1: Live Dashboard Tiles (Week 10)

#### Backend Tasks

- [ ] **Dashboard Data API**
  ```javascript
  GET /api/dashboards/:id/data
  // Returns all tile data in one response
  {
    tiles: [
      { id, reportId, data: { rows, visual, encodings }, timestamp }
    ]
  }
  ```

- [ ] **Dashboard Widget Execution**
  - Fetch report configuration from widget
  - Execute report query with dashboard-level slicer values
  - Return formatted data for chart rendering
  - Cache results (5-minute TTL default)

#### Frontend Tasks

- [ ] **Dashboard Tile Rendering**
  - Create `DashboardTile.tsx` component
  - Render live Chart.js visualizations (not just names)
  - Support: Table, Bar, Line, Pie, Donut, KPI Card
  - Show "Last Updated" timestamp on each tile

- [ ] **Global Dashboard Slicers**
  - Add slicer panel at top of dashboard view
  - Date Range slicer (affects all tiles)
  - Branch dropdown slicer
  - GSTIN dropdown slicer
  - "Refresh All" button → re-runs all tiles with new slicer values

- [ ] **Tile Interactions**
  - Hover -> Elevate tile slightly
  - Three-dot menu on each tile:
    - Edit Report
    - Remove from Dashboard
    - Refresh Tile
    - Export (CSV/XLSX)
  - Click title → Navigate to full report view

- [ ] **Tile Grid Layout**
  - Responsive grid (2x2, 3x3 based on screen size)
  - Fixed tile sizes initially (drag & drop in Phase 4)
  - Auto-wrap on smaller screens

### Part 2: Folder Organization System (Week 11-12)

#### Backend Tasks

- [ ] **Folder Database Schema**
  ```sql
  CREATE TABLE report_folders (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT,
    parent_folder_id TEXT REFERENCES report_folders(id),
    color_tag TEXT,
    created_by TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  ALTER TABLE saved_reports ADD COLUMN folder_id TEXT REFERENCES report_folders(id);

  CREATE TABLE folder_permissions (
    folder_id TEXT REFERENCES report_folders(id),
    role TEXT,
    permission TEXT,
    PRIMARY KEY (folder_id, role)
  );
  ```

- [ ] **Folder API Endpoints**
  ```javascript
  POST   /api/folders              // Create folder
  GET    /api/folders              // List all folders (tree structure)
  GET    /api/folders/:id          // Get folder details
  PUT    /api/folders/:id          // Update folder
  DELETE /api/folders/:id          // Delete folder (move reports to parent)
  GET    /api/folders/:id/reports  // List reports in folder
  ```

- [ ] **Report-Folder Operations**
  ```javascript
  PUT /api/reports/:id/move
  // Move report to different folder
  { folderId: "folder_123" }
  ```

- [ ] **Folder Permissions Logic**
  - Inherit permissions from parent folder by default
  - Allow custom permissions per folder
  - Check user role against folder permissions on access

#### Frontend Tasks

- [ ] **Folder Tree Sidebar**
  - Create `FolderTree.tsx` component
  - Collapsible folder structure
  - Icons: 📁 for folders, 📄 for reports
  - Expand/collapse on click
  - Highlight selected folder

- [ ] **Folder Creation Modal**
  - Create `CreateFolderModal.tsx`
  - Form fields:
    - Folder Name (required)
    - Description (optional)
    - Parent Folder (dropdown)
    - Permissions (checkbox: inherit from parent)
    - Color Tag (6 color options: purple, blue, green, orange, red, gray)
  - POST to `/api/folders` on submit

- [ ] **Report Card with Folder Badge**
  - Add folder badge showing current folder
  - Preview thumbnail of chart/table
  - Metadata: "Created X days ago by User"
  - Tags display
  - Action icons: View | Edit | Pin | Delete

- [ ] **Move to Folder Functionality**
  - Right-click context menu on report cards
  - "Move to Folder" → Shows folder selection dropdown
  - PUT /api/reports/:id/move
  - Update sidebar tree after move

- [ ] **Drag & Drop (Optional, can defer to Phase 4)**
  - Drag report cards
  - Drop on folder in tree
  - Visual feedback during drag

- [ ] **Folder Management**
  - Rename folder (inline edit in tree)
  - Delete folder (confirmation dialog)
  - Move folder to different parent
  - Edit folder permissions

### Part 3: Integration & Polish (Week 12)

- [ ] **Dashboard + Folders Integration**
  - When saving report, allow selecting folder
  - When pinning to dashboard, fetch from any folder
  - Dashboard tiles link to reports (open in folder context)

- [ ] **Search & Filter**
  - Search box: "Search reports..." (searches across all folders)
  - Filter by folder
  - Filter by tags
  - Sort options: Recent, Name, Creator

- [ ] **Breadcrumb Navigation**
  - Show current path: "Sales Reports > Q4 2025 > Regional"
  - Click breadcrumb to navigate up hierarchy

- [ ] **Performance Optimization**
  - Lazy load folder contents
  - Virtualize long report lists
  - Batch fetch dashboard tile data (one API call)
  - Implement request debouncing for search

---

## Updated Acceptance Criteria

### Sprint D (Dashboard & Folders) ✅

**Live Dashboard Tiles:**
- [ ] Dashboard displays actual charts/KPIs (not just names)
- [ ] Each tile shows live visualization (bar/line/pie/donut/table)
- [ ] Global slicers (Date, Branch, GSTIN) at dashboard level
- [ ] "Refresh All" button updates all tiles with new slicer values
- [ ] Tile menu provides Edit/Remove/Refresh/Export actions
- [ ] Clicking tile title opens full report view
- [ ] "Last Updated" timestamp visible on each tile

**Folder Organization:**
- [ ] Folder tree sidebar with expand/collapse
- [ ] User can create new folder with name/description/color
- [ ] Reports can be moved between folders (drag or context menu)
- [ ] Nested folders work (Sales > Q4 2025 > By Region)
- [ ] Folder permissions restrict access by role
- [ ] Report cards show folder badge
- [ ] Search works across all folders
- [ ] Breadcrumb navigation shows current path

---

## Updated API Structure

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
│   ├── PUT /saved/:id/move # Move to folder
│   ├── DELETE /saved/:id   # Delete report
│   └── POST /:proc/export  # Export (CSV/XLSX)
├── dashboards/
│   ├── GET /               # List dashboards
│   ├── GET /:id            # Get dashboard details
│   ├── GET /:id/data       # Get all tile data (NEW)
│   ├── POST /              # Create dashboard
│   ├── PUT /:id            # Update dashboard
│   ├── DELETE /:id         # Delete dashboard
│   └── /widgets/*          # Widget management
├── folders/                # NEW
│   ├── GET /               # List all folders (tree)
│   ├── GET /:id            # Get folder details
│   ├── GET /:id/reports    # List reports in folder
│   ├── POST /              # Create folder
│   ├── PUT /:id            # Update folder
│   └── DELETE /:id         # Delete folder
└── meta/
    ├── GET /branches       # Branch list
    └── GET /gstins         # GSTIN list
```

---

## Updated Frontend Structure

```
src/
├── pages/
│   ├── Datasets.tsx               # List all datasets
│   ├── CreateDatasetSQL.tsx       # NEW: Paste SQL
│   ├── CreateDatasetSP.tsx        # NEW: Select SP
│   ├── ReportBuilderWizard.tsx    # NEW: Unified wizard
│   ├── ReportBuilder.tsx          # EXISTING (to refactor)
│   ├── Dashboards.tsx             # UPDATED: Live tiles
│   └── DashboardView.tsx          # NEW: Single dashboard with tiles
├── components/
│   ├── SQLEditor.tsx              # NEW: Monaco wrapper
│   ├── ParameterDetector.tsx      # NEW: Param inference UI
│   ├── ChartTypeSelector.tsx      # NEW: Visual picker
│   ├── FieldMapper.tsx            # NEW: X/Y/Series mapping
│   ├── FormatBuilder.tsx          # NEW: Number/date formats
│   ├── DashboardTile.tsx          # NEW: Live tile with chart
│   ├── DashboardSlicers.tsx       # NEW: Global slicer panel
│   ├── FolderTree.tsx             # NEW: Sidebar folder navigation
│   ├── FolderCreateModal.tsx      # NEW: Create folder dialog
│   ├── ReportCard.tsx             # UPDATED: Add folder badge
│   ├── ParamForm.tsx              # EXISTING: Reuse
│   ├── SlicerDateRange.tsx        # EXISTING: Reuse
│   ├── SlicerBranch.tsx           # EXISTING: Reuse
│   └── SlicerGSTIN.tsx            # EXISTING: Reuse
└── lib/
    ├── sqlValidator.ts            # NEW: SQL validation
    ├── parameterParser.ts         # NEW: @param detection
    └── folderUtils.ts             # NEW: Folder tree manipulation
```

---

## Design Mockups Reference

See `docs/` folder for visual mockups:
- `dashboard_with_live_reports_*.png` - Shows live dashboard tiles
- `reports_with_folders_*.png` - Shows folder tree sidebar
- `folder_creation_modal_*.png` - Shows create folder dialog

Full design specifications: `dashboard_and_folders_guide.md`

---

**Sprint D Status:** Ready for Implementation  
**Next Action:** Backend folder schema + Dashboard data API  
**Estimated Effort:** 3 weeks (10-15% of Phase 3 timeline)
