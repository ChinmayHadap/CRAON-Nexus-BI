# CRAON Nexus Studio - Enhancement Roadmap v4.5

## Current Status: ✅ Production Ready v4.4.1
- API Integration Complete
- Indian Formatting & Totals
- Save/Pin with localStorage
- Export CSV/XLSX
- Professional BI UI

---

## Phase 2 Enhancements (Optional)

### 1. Table Pagination + Column Sorting 📊

**Priority**: High (Performance & UX)  
**Effort**: Medium (2-3 days)

#### Features:
- **Client-side pagination**: 25/50/100 rows per page
- **Column sorting**: Click headers to sort ASC/DESC
- **Sort indicators**: ↑↓ arrows in column headers
- **Performance**: Handle large datasets (1000+ rows)

#### Implementation:
```typescript
// New component: src/components/DataTable.tsx
interface DataTableProps {
  data: any[];
  pageSize?: number;
  sortable?: boolean;
}

// Features:
- usePagination() hook
- useSorting() hook  
- Column header click handlers
- Page navigation controls
```

#### API Impact:
- **None** - Pure client-side enhancement
- Future: Server-side pagination via `?page=1&limit=50&sort=DocDate:desc`

---

### 2. Role-Based Dataset Hiding 🔐

**Priority**: High (Security & Compliance)  
**Effort**: Medium (3-4 days)

#### Features:
- **Client filtering**: Hide datasets based on user roles
- **API enforcement**: Server validates dataset access
- **Role mapping**: Finance sees all, Branch sees subset
- **Graceful degradation**: Show "Access Denied" vs hiding

#### Implementation:

**Client Side:**
```typescript
// src/lib/permissions.ts
export function filterDatasetsByRole(datasets: Dataset[], userRoles: string[]): Dataset[] {
  return datasets.filter(dataset => {
    if (userRoles.includes('Finance')) return true;
    if (userRoles.includes('Branch:PUNE') && dataset.name.includes('branch')) return true;
    return dataset.allowedRoles?.some(role => userRoles.includes(role));
  });
}
```

**API Side:**
```javascript
// Enhanced /api/datasets endpoint
app.get("/api/datasets", (req, res) => {
  const userRoles = req.header("x-user-roles") || "";
  const allDatasets = [...]; // Full list
  const filteredDatasets = filterByRole(allDatasets, userRoles);
  res.json(filteredDatasets);
});
```

#### Database Schema:
```sql
-- New table: cfg.DatasetPermissions
CREATE TABLE cfg.DatasetPermissions (
  DatasetName NVARCHAR(100),
  RoleName NVARCHAR(50),
  AccessLevel NVARCHAR(20) -- 'READ', 'EXECUTE', 'EXPORT'
);
```

---

### 3. Persisted Dashboards (Server-Side) 💾

**Priority**: Medium (Enterprise Feature)  
**Effort**: High (5-7 days)

#### Features:
- **Server storage**: Dashboards saved to database, not localStorage
- **User isolation**: Each user sees their own dashboards
- **Sharing**: Optional dashboard sharing between users
- **Layouts**: Grid positions, widget sizes, refresh intervals

#### Implementation:

**Database Schema:**
```sql
CREATE TABLE cfg.Dashboard (
  DashboardId UNIQUEIDENTIFIER PRIMARY KEY,
  UserId NVARCHAR(100),
  Name NVARCHAR(200),
  Layout NVARCHAR(MAX), -- JSON grid layout
  IsShared BIT DEFAULT 0,
  CreatedAt DATETIME2,
  UpdatedAt DATETIME2
);

CREATE TABLE cfg.DashboardWidget (
  WidgetId UNIQUEIDENTIFIER PRIMARY KEY,
  DashboardId UNIQUEIDENTIFIER,
  ReportId UNIQUEIDENTIFIER,
  Position NVARCHAR(50), -- "x:0,y:0,w:6,h:4"
  RefreshInterval INT -- seconds
);
```

**API Endpoints:**
```javascript
// New endpoints
GET    /api/dashboards           // List user's dashboards
POST   /api/dashboards           // Create dashboard
PUT    /api/dashboards/:id       // Update layout
DELETE /api/dashboards/:id       // Delete dashboard
POST   /api/dashboards/:id/share // Share dashboard
```

**Client Enhancement:**
```typescript
// Replace localStorage with API calls
// src/lib/dashboardApi.ts
export async function saveDashboard(dashboard: Dashboard): Promise<void> {
  await apiJson('/api/dashboards', { method: 'POST', body: JSON.stringify(dashboard) });
}
```

---

### 4. Prebuilt Slicers (Reusable Controls) 🎛️

**Priority**: Medium (UX Enhancement)  
**Effort**: Medium (3-4 days)

#### Features:
- **Global slicers**: Branch, GSTIN, Date Range, Company
- **Reusable components**: Drop-in slicer controls
- **Auto-population**: Slicers populated from API data
- **Cross-report filtering**: Apply slicers to multiple reports

#### Implementation:

**New Components:**
```typescript
// src/components/slicers/
├── BranchSlicer.tsx     // Multi-select branch dropdown
├── GSTINSlicer.tsx      // GSTIN input with validation
├── DateRangeSlicer.tsx  // From/To date picker
├── CompanySlicer.tsx    // Company dropdown
└── SlicerBar.tsx        // Container for all slicers
```

**API Enhancement:**
```javascript
// New endpoints for slicer data
GET /api/slicers/branches  // Returns: ["PUNE", "MUMBAI", "DELHI"]
GET /api/slicers/gstins    // Returns: ["27ABCDE1234F1Z5", ...]
GET /api/slicers/companies // Returns: ["Acme Corp", "Beta Ltd", ...]
```

**Usage:**
```typescript
// In ReportBuilder.tsx
<SlicerBar 
  onSlicerChange={(slicers) => setGlobalSlicers(slicers)}
  initialValues={globalSlicers}
/>
```

---

## Implementation Priority

### Phase 2A (Immediate - 1 week)
1. **Table Pagination + Sorting** - Performance & UX critical
2. **Role-Based Dataset Hiding** - Security requirement

### Phase 2B (Next - 2 weeks)  
3. **Prebuilt Slicers** - UX enhancement
4. **Persisted Dashboards** - Enterprise feature

---

## Technical Considerations

### Dependencies to Add:
```json
{
  "react-table": "^7.8.0",           // Table pagination/sorting
  "react-grid-layout": "^1.3.4",    // Dashboard layouts
  "react-select": "^5.7.0",         // Enhanced dropdowns
  "date-fns": "^2.29.3"             // Date utilities
}
```

### Performance Optimizations:
- **Virtual scrolling** for large tables (react-window)
- **Debounced search** for slicer inputs
- **Memoized components** to prevent re-renders
- **API response caching** (React Query)

### Security Enhancements:
- **JWT token validation** for API calls
- **Role-based routing** (React Router guards)
- **Audit logging** for sensitive operations
- **CSRF protection** for state-changing operations

---

## Backward Compatibility

All enhancements will be **additive only**:
- ✅ Existing localStorage dashboards migrate to server
- ✅ Current API endpoints remain unchanged
- ✅ No breaking changes to existing functionality
- ✅ Progressive enhancement approach

---

## Success Metrics

### Phase 2A Success:
- [ ] Tables handle 1000+ rows smoothly
- [ ] Role-based access working for 3+ user types
- [ ] Zero breaking changes to existing features

### Phase 2B Success:
- [ ] Dashboards persist across devices/browsers
- [ ] Slicers reduce parameter entry time by 50%
- [ ] Enterprise-ready multi-user experience

---

**Next Steps**: Choose which enhancement to implement first based on business priority and user feedback.

**Estimated Timeline**: 4-6 weeks for complete Phase 2 implementation.

---

**Document Version**: v4.5 Roadmap  
**Created**: January 7, 2026  
**Status**: Ready for Implementation Planning