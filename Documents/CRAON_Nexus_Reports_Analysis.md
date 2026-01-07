# CRAON Nexus Reports — Technical Analysis Document
**Date:** January 5, 2026  
**Analyst:** KIRO Solutions Analyst  
**Version:** 1.1 (Updated for StarterPack v3)

---

## 1. Executive Summary

**What This Repository Does:**
CRAON Nexus Reports is a metadata-driven reporting web application that renders stored procedure results as interactive tables, charts, KPIs, and dashboards. The system provides secure role-based access (Admin/ReportUser) and supports multiple database providers through DbProviderFactories abstraction.

**What It Does NOT Do:**
- ETL/Data pipeline processing (separate concern)
- GST/e-invoice/e-way bill APIs (out of scope)
- Ad-hoc SQL query execution (only registered stored procedures)
- Real-time data streaming or complex data transformations

**Current State:** 
StarterPack v3 with significant improvements. Core API endpoints implemented with execution logging, timeout enforcement, and CSV export. React UI enhanced with export functionality. Key missing features: parameter editing, field mapping, complete builder workflow, and report catalog.

---

## 2. Artifacts Inventory

| Relative Path | Type | Purpose |
|---|---|---|
| `CRAON_Nexus_Reports_KIRO_BuildSpec.md` | Documentation | Primary build specification and requirements |
| `CRAON_Nexus_Reports_KIRO_StarterPrompt.md` | Documentation | Comprehensive implementation prompt for KIRO |
| `CRAON_Nexus_PhasePlan.md` | Documentation | Multi-phase project plan including ETL pipeline |
| `rpt_sp_sales_register_stub_mssql.sql` | SQL | Sample stored procedure for SQL Server |
| `rpt_sp_sales_register_stub_hana.sql` | SQL | Sample stored procedure for SAP HANA |
| `CRAON_Nexus_StarterPack_v3/` | Project Root | Main application source code (v3 update) |
| `CRAON_Nexus_StarterPack_v3/ddl/metadata_mssql.sql` | SQL DDL | Metadata schema definition |
| `CRAON_Nexus_StarterPack_v3/ddl/seed_report_bar.sql` | SQL DML | **NEW:** Demo dataset and bar chart report seed data |
| `CRAON_Nexus_StarterPack_v3/api/` | C# Web API | ASP.NET Web API 2 backend with enhanced features |
| `CRAON_Nexus_StarterPack_v3/studio/` | React App | TypeScript React frontend with export functionality |
| `CRAON_Nexus_StarterPack_v3/README.md` | Documentation | v3 update notes and quickstart guide |

---

## 3. Architecture Summary

```
┌─────────────────┐    ┌──────────────────┐    ┌─────────────────┐
│   React Studio  │    │   ASP.NET API    │    │   SQL Server    │
│   (Vite + TS)   │◄──►│   (Web API 2)    │◄──►│   / SAP HANA    │
├─────────────────┤    ├──────────────────┤    ├─────────────────┤
│ • LoginPage     │    │ • AuthController │    │ • cfg.* tables  │
│ • ProcPicker    │    │ • BuilderCtrl    │    │ • rpt.* procs   │
│ • ReportRunner  │    │ • ReportsCtrl    │    │ • Sample data   │
│ • ChartRenderer │    │ • DbFactory      │    │                 │
│ • Visual Registry│   │ • OWIN Cookie    │    │                 │
└─────────────────┘    └──────────────────┘    └─────────────────┘
        │                        │                        │
        │                        │                        │
    /app/ path              Cookie Auth              DbProviderFactories
   (IIS hosting)           (Admin/ReportUser)        (Provider-agnostic)
```

**Key Components:**
- **Frontend:** React 18 + Vite + TypeScript, Chart.js with plugins
- **Backend:** ASP.NET Web API 2 (.NET Framework 4.5) with OWIN
- **Database:** Provider-agnostic via DbProviderFactories (SQL Server primary, HANA future)
- **Authentication:** Cookie-based with role authorization
- **Hosting:** IIS/IIS Express, React app served at `/app/` path

---

## 4. Data & Metadata Model

### cfg.Dataset
| Column | Type | Purpose |
|---|---|---|
| DatasetId | INT IDENTITY PK | Unique dataset identifier |
| Name | NVARCHAR(200) | Display name for dataset |
| ProcName | SYSNAME | Stored procedure name (without schema) |
| TimeoutSec | INT DEFAULT 60 | Execution timeout in seconds |
| IsCompanyScoped | BIT DEFAULT 1 | Whether requires @CompanyCode parameter |

### cfg.DatasetParam
| Column | Type | Purpose |
|---|---|---|
| DatasetParamId | INT IDENTITY PK | Unique parameter identifier |
| DatasetId | INT FK | Reference to parent dataset |
| ParamName | SYSNAME | Parameter name (e.g., @FromDate) |
| DbType | NVARCHAR(30) | Database type (DATE, NVARCHAR, INT) |
| IsRequired | BIT DEFAULT 1 | Whether parameter is mandatory |
| UiControl | NVARCHAR(30) | UI control type (DatePicker, TextBox, Dropdown) |
| UiSourceSql | NVARCHAR(MAX) | SQL for dropdown options |
| DefaultSource | NVARCHAR(30) | Default value source (@TODAY, @SESSION:CompanyCode) |

### cfg.ReportDef
| Column | Type | Purpose |
|---|---|---|
| ReportId | INT IDENTITY PK | Unique report identifier |
| Title | NVARCHAR(200) | Report display title |
| Category | NVARCHAR(100) | Report category for organization |
| Mode | NVARCHAR(20) | Visualization mode (report, chart, dashboard) |
| DatasetId | INT FK | Reference to dataset |
| LayoutJson | NVARCHAR(MAX) | Complete report configuration as JSON |
| IsActive | BIT DEFAULT 1 | Whether report is available |
| CreatedBy | NVARCHAR(100) | User who created the report |
| CreatedAt | DATETIME2 | Creation timestamp |

### cfg.ExecLog
| Column | Type | Purpose |
|---|---|---|
| ExecId | BIGINT IDENTITY PK | Unique execution identifier |
| ReportId | INT | Reference to report (nullable) |
| DatasetId | INT | Reference to dataset (nullable) |
| RanBy | NVARCHAR(100) | User who executed the report |
| RanAt | DATETIME2 | Execution timestamp |
| ParamsJson | NVARCHAR(MAX) | Parameters used in JSON format |
| Rows | INT | Number of rows returned |
| DurationMs | INT | Execution time in milliseconds |
| Status | NVARCHAR(20) | Execution status (OK, ERROR) |
| ErrorMsg | NVARCHAR(MAX) | Error message if failed |

---

## 5. API Review

### Implemented Endpoints

| Method | Endpoint | Controller | Purpose | Auth | Status |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | AuthController | User authentication | None | ✅ Implemented |
| POST | `/api/auth/logout` | AuthController | User logout | None | ✅ Implemented |
| GET | `/api/builder/procs` | BuilderController | List rpt schema procedures | Admin | ✅ Implemented |
| POST | `/api/builder/datasets` | BuilderController | Create new dataset | Admin | ✅ Implemented |
| POST | `/api/reports/{procName}/run` | ReportsController | Execute stored procedure | Authorized | ✅ **Enhanced in v3** |
| POST | `/api/reports/{procName}/export` | ReportsController | **NEW:** CSV export with streaming | Authorized | ✅ **New in v3** |

### Missing Endpoints (Per Spec)
- `GET /api/builder/datasets/{id}/params/discover` - Parameter discovery
- Report definition CRUD operations
- Parameter configuration endpoints

### **v3 Enhancements:**
- **Execution Logging:** All report runs now write to `cfg.ExecLog` with performance metrics
- **Timeout Enforcement:** Per-dataset timeout from `cfg.Dataset.TimeoutSec` is enforced
- **CSV Export:** Server-streamed CSV export prevents memory issues with large datasets
- **Error Handling:** Improved error logging and response handling

### Authentication Flow
1. **Login:** POST to `/api/auth/login` with username/password
2. **Stub Implementation:** Hardcoded admin/admin credentials
3. **Cookie Auth:** OWIN cookie authentication with roles
4. **Authorization:** Controller-level `[Authorize(Roles="Admin")]` attributes

### Provider Abstraction
- **DbFactory:** Uses `ConfigurationManager.ConnectionStrings["NexusWarehouse"]`
- **Provider Support:** `DbProviderFactories.GetFactory(providerName)`
- **Current:** `System.Data.SqlClient` for SQL Server
- **Future:** `Sap.Data.Hana` for SAP HANA

---

## 6. UI Review

### Current React Structure
```
src/
├── api/client.ts          # HTTP client wrapper
├── auth/LoginPage.tsx     # Authentication UI
├── builder/ProcPicker.tsx # Procedure selection (basic)
├── viewer/ReportRunner.tsx # Report execution and display
├── visuals/
│   ├── registry.ts        # Type definitions
│   ├── ChartRenderer.tsx  # Chart.js integration
│   ├── KPI.tsx           # KPI component (stub)
│   ├── Progress.tsx      # Progress bar component (stub)
│   └── Bullet.tsx        # Bullet chart component (stub)
└── components/TableRenderer.tsx # Data table display
```

### Implemented Features
- **Login:** Basic form with hardcoded credentials
- **Procedure Listing:** Displays available `rpt.*` procedures
- **Report Execution:** Hardcoded execution of `sp_sales_register`
- **Visualization Modes:** Table, Chart (Line/Bar/Pie/Waterfall/Treemap/Heatmap), KPI, Progress, Bullet
- **Chart.js Integration:** Core charts + plugins for advanced types
- **CSV Export:** **NEW in v3** - Export button with blob download functionality

### Missing Features (Critical Gaps)
- **Parameter Editor:** No UI for configuring procedure parameters
- **Field Mapper:** No field mapping configuration interface
- **Report Builder:** No complete builder workflow (ProcPicker → ParamEditor → VizSelector → FieldMapper → Save)
- **Report Catalog:** No report browsing/search interface
- **Print View:** No print-friendly formatting

### **v3 UI Enhancements:**
- **Export Button:** Added CSV export functionality to ReportRunner
- **Enhanced API Client:** Added `apiBlob()` function for binary downloads
- **Better Error Handling:** Improved status messages and error display

### Visual Registry Coverage
- **Implemented:** Table, Line, Bar, Pie, Waterfall, Treemap, Heatmap (Matrix), KPI, Progress, Bullet
- **Missing:** Area, Spline, Column, Stacked, 100% Stacked, Combo, Donut, Funnel, Scatter, Bubble, Histogram, Box Plot
- **Plugin Dependencies:** Correctly included chartjs plugins for advanced chart types

---

## 7. Stored Procedure Contract

### Standard Parameters (Recommended)
- `@CompanyCode NVARCHAR(20)` - Company/tenant identifier
- `@FromDate DATE` - Start date for date range queries
- `@ToDate DATE` - End date for date range queries
- `@AsOfDate DATE` - Point-in-time date for snapshot queries
- `@BPCode NVARCHAR(50)` - Business partner filter (optional)
- `@Page INT` - Page number for pagination
- `@PageSize INT` - Records per page

### Sample Implementation Analysis

**SQL Server Version (`rpt_sp_sales_register_stub_mssql.sql`):**
- ✅ Follows parameter contract
- ✅ Implements pagination with `OFFSET/FETCH`
- ✅ Handles optional parameters with NULL checks
- ✅ Provides synthetic data fallback
- ✅ Returns consistent column structure

**SAP HANA Version (`rpt_sp_sales_register_stub_hana.sql`):**
- ✅ SQLScript procedure syntax
- ✅ Equivalent parameter contract
- ✅ HANA-specific pagination with `LIMIT/OFFSET`
- ✅ Dynamic table existence checking
- ✅ Maintains column compatibility with SQL Server version

### Output Column Mapping Readiness
**Current Output Columns:**
- `PostingDate` → Can map to `category` for time-series charts
- `DocNum` → Identifier field
- `BPCode`, `BPName` → Grouping/series fields
- `NetAmount`, `TaxAmount`, `GrossAmount` → Numeric values for charts

**Missing Mappings for Advanced Charts:**
- No `x`/`y` coordinates for scatter/bubble charts
- No `min`/`q1`/`median`/`q3`/`max` for box plots
- No `step`/`deltaValue` for waterfall charts
- No hierarchical fields for treemap charts

---

## 8. Cross-Check vs Build Spec

### ✅ Matches Build Spec
- **Tech Stack:** ASP.NET Web API 2, React + Vite + TypeScript, Chart.js + plugins
- **Database Abstraction:** DbProviderFactories implementation
- **Authentication:** OWIN cookie auth with roles
- **Metadata Schema:** All cfg.* tables implemented correctly
- **Visual Catalog:** Chart.js plugins for waterfall/treemap/matrix/box included
- **Folder Structure:** Matches specified `/api`, `/studio`, `/ddl` layout

### ❌ Missing from Implementation
- **Parameter Editor:** No UI component for parameter configuration
- **Field Mapper:** No field mapping interface
- **Complete Builder Workflow:** Missing VizSelector and Save functionality
- **Export Endpoints:** No CSV/Excel export implementation
- **Execution Logging:** No ExecLog writes on report execution
- **Report Catalog:** No viewer catalog interface
- **Advanced Chart Types:** Missing Area, Spline, Combo, Funnel, Scatter, Bubble, Histogram, Box
- **Dashboard Mode:** No dashboard grid editor
- **Performance Features:** No timeout handling, streaming exports, or row limits

### 🔄 Partial Implementation
- **Visual Registry:** Type definitions exist but incomplete renderer coverage
- **Chart Renderer:** Basic Chart.js integration but missing field mapping logic
- **Security:** Authentication stub in place but needs Identity 2 upgrade
- **Stored Procedure Execution:** Basic execution works but no parameter validation

---

## 9. Performance & Security Notes

### Performance Considerations
- **Timeout Configuration:** Per-dataset timeout defined in cfg.Dataset but not enforced in API
- **Pagination:** Implemented in sample SPs but no client-side row limits
- **Streaming Exports:** Not implemented (critical for large datasets)
- **Caching:** No caching strategy for heavy reports
- **Target SLA:** P95 ≤ 3s specified but no monitoring implementation

### Security Implementation
- **Authentication:** Basic cookie auth with hardcoded credentials (needs Identity 2)
- **Authorization:** Role-based access control implemented at controller level
- **Database Security:** Connection string uses trusted connection (appropriate for dev)
- **Input Validation:** Basic procedure name validation but needs enhancement
- **SQL Injection Prevention:** Uses parameterized queries correctly
- **HTTPS:** Not enforced (needs production configuration)

### Security Gaps
- **Procedure Name Sanitization:** Basic validation but could be strengthened
- **Parameter Validation:** No type checking before SP execution
- **Rate Limiting:** No throttling implementation
- **Audit Logging:** ExecLog schema exists but not populated
- **Error Handling:** Generic error messages could leak information

---

## 10. Risks, Assumptions, and Open Items

### High-Risk Items
1. **Missing Core Features:** Parameter editor and field mapper are critical for Phase-1 DoD
2. **Export Functionality:** Large dataset exports without streaming could cause memory issues
3. **Authentication Upgrade:** Stub login not suitable for production
4. **Performance Monitoring:** No SLA enforcement or monitoring

### Medium-Risk Items
1. **Chart Type Coverage:** Missing 50% of specified visualization types
2. **Error Handling:** Limited error handling in both API and UI
3. **Database Provider Switch:** HANA compatibility not tested
4. **Security Hardening:** Multiple security gaps need addressing

### Assumptions Made
1. **Database Schema:** Assumes `rpt` schema exists and contains allowed procedures
2. **Connection String:** Assumes `NexusWarehouse` connection string configured
3. **IIS Hosting:** Assumes IIS/IIS Express hosting environment
4. **Chart.js Compatibility:** Assumes all required plugins work together
5. **Browser Support:** Assumes modern browser with ES2020 support

### Open Items
1. **Identity Provider:** Choice between Identity 2, OIDC, or custom implementation
2. **Export Format:** Excel export implementation approach (EPPlus, ClosedXML, etc.)
3. **Caching Strategy:** Redis, in-memory, or database-based caching
4. **Monitoring Solution:** Application Insights, custom logging, or third-party
5. **Deployment Strategy:** IIS deployment, containerization, or cloud hosting

---

## 11. Setup & Smoke Test

### Prerequisites
- SQL Server instance with `NEXUS_DW` database
- Visual Studio 2019+ or VS Code with C# extension
- Node.js 18+ for React development
- IIS Express or IIS for hosting

### Database Setup
```sql
-- 1. Create database
CREATE DATABASE NEXUS_DW;
GO

-- 2. Apply metadata schema
USE NEXUS_DW;
GO
-- Execute: temp_extract/CRAON_Nexus_StarterPack_v2/ddl/metadata_mssql.sql

-- 3. Create sample stored procedure
-- Execute: rpt_sp_sales_register_stub_mssql.sql
```

### API Setup
```bash
# 1. Navigate to API directory
cd temp_extract/CRAON_Nexus_StarterPack_v2/api

# 2. Update web.config connection string
# Modify NexusWarehouse connection string to match your SQL Server

# 3. Build and run
# Open in Visual Studio and press F5, or use IIS Express
```

### Studio Setup
```bash
# 1. Navigate to Studio directory
cd temp_extract/CRAON_Nexus_StarterPack_v2/studio

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev

# 4. Build for production
npm run build
```

### Smoke Test Checklist
- [ ] **Database Connection:** API can connect to NEXUS_DW database
- [ ] **Authentication:** Can login with admin/admin credentials
- [ ] **Procedure Discovery:** ProcPicker shows `sp_sales_register` in list
- [ ] **Report Execution:** ReportRunner can execute sample procedure
- [ ] **Table Display:** Results display in TableRenderer
- [ ] **Chart Rendering:** Can switch to chart mode and see visualization
- [ ] **Error Handling:** Invalid requests return appropriate error messages

### Expected Test Results
1. **Login Success:** Should see "CRAON Nexus Reports" main interface
2. **Procedure List:** Should display `sp_sales_register` in left panel
3. **Report Execution:** Should return 30 synthetic rows with sales data
4. **Chart Display:** Should render bar/line/pie charts with sample data
5. **Performance:** Initial load should complete within 3 seconds

---

## 12. Recommended Next Steps (Prioritized)

### Phase 1: Core Functionality (Critical)
1. **Implement Parameter Editor UI** - Enable dynamic parameter configuration
2. **Add Field Mapper Component** - Allow column-to-visualization field mapping
3. **Complete Builder Workflow** - Connect ProcPicker → ParamEditor → VizSelector → FieldMapper → Save
4. **Implement Export Endpoints** - Add CSV/Excel streaming export functionality
5. **Add Execution Logging** - Write to cfg.ExecLog on every report execution

### Phase 2: Enhanced Visualization (High Priority)
6. **Complete Chart Type Coverage** - Implement missing visualization types (Area, Spline, Combo, etc.)
7. **Add Report Catalog UI** - Build viewer interface for report browsing
8. **Implement Dashboard Mode** - Add dashboard grid editor and multi-widget support
9. **Add Print View** - Implement print-friendly report formatting
10. **Enhance Error Handling** - Improve error messages and validation

### Phase 3: Production Readiness (Medium Priority)
11. **Upgrade Authentication** - Replace stub login with Identity 2 or OIDC
12. **Add Performance Monitoring** - Implement SLA monitoring and alerting
13. **Security Hardening** - Add input validation, rate limiting, and audit logging
14. **HANA Compatibility Testing** - Verify provider switching works correctly
15. **Documentation** - Create deployment and user guides

---

## 13. Appendix A: Endpoint Contract Table

| Endpoint | Method | Request Body | Response | Auth | Status |
|---|---|---|---|---|---|
| `/api/auth/login` | POST | `{username, password}` | `{username, roles[]}` | None | ✅ Implemented |
| `/api/auth/logout` | POST | None | `{}` | None | ✅ Implemented |
| `/api/builder/procs` | GET | None | `string[]` | Admin | ✅ Implemented |
| `/api/builder/datasets` | POST | `{name, procName, timeoutSec, isCompanyScoped}` | `{datasetId}` | Admin | ✅ Implemented |
| `/api/builder/datasets/{id}/params/discover` | GET | None | `Parameter[]` | Admin | ❌ Missing |
| `/api/reports/{procName}/run` | POST | `{companyCode, fromDate, toDate, bpCode?, page, pageSize}` | `{rows: DataTable}` | User | ✅ Implemented |
| `/api/reports/{datasetId}/export` | POST | `{format, params}` | `Stream` | User | ❌ Missing |

---

## 14. Appendix B: Visuals & Required Column Mappings

| Chart Type | Required Fields | Optional Fields | Implementation Status |
|---|---|---|---|
| Table | any columns | - | ✅ Complete |
| Pivot | rowField, colField, value | - | ❌ Missing |
| KPI | value | target, min, max, thresholds | 🔄 Basic stub |
| Progress | value | min, max | 🔄 Basic stub |
| Bullet | value | target, min, max, thresholds | 🔄 Basic stub |
| Line | category, value | series | ✅ Complete |
| Area | category, value | series | ❌ Missing |
| Spline | category, value | series | ❌ Missing |
| Bar | category, value | series | ✅ Complete |
| Column | category, value | series | ❌ Missing |
| Stacked | category, value | series | ❌ Missing |
| 100% Stacked | category, value | series | ❌ Missing |
| Combo | category, valueBar, valueLine | - | ❌ Missing |
| Pie | category, value | - | ✅ Complete |
| Donut | category, value | - | ❌ Missing |
| Waterfall | step, deltaValue | isSubtotal | 🔄 Plugin included |
| Funnel | stage, value | - | ❌ Missing |
| Treemap | node, value | parent | 🔄 Plugin included |
| Scatter | x, y | series | ❌ Missing |
| Bubble | x, y, size | series | ❌ Missing |
| Heatmap | xBin, yBin, value | - | 🔄 Plugin included |
| Histogram | value OR binLabel, count | - | ❌ Missing |
| Box Plot | group, min, q1, median, q3, max | - | 🔄 Plugin included |

---

## 15. Appendix C: Build/Run Commands & Environment Keys

### API Build Commands
```bash
# Visual Studio
# Open temp_extract/CRAON_Nexus_StarterPack_v2/api/ in VS
# Press F5 to build and run

# MSBuild (if needed)
msbuild /p:Configuration=Release
```

### Studio Build Commands
```bash
# Development
npm run dev          # Start Vite dev server on http://localhost:5173

# Production Build
npm run build        # Build to dist/ folder
npm run preview      # Preview production build

# Serve built files
# Copy dist/ contents to IIS wwwroot/app/ folder
```

### Environment Configuration Keys

**web.config (API)**
```xml
<connectionStrings>
  <add name="NexusWarehouse" 
       connectionString="Server=.;Database=NEXUS_DW;Trusted_Connection=True;" 
       providerName="System.Data.SqlClient" />
</connectionStrings>
```

**For SAP HANA (Future)**
```xml
<connectionStrings>
  <add name="NexusWarehouse" 
       connectionString="Server=hana-server:30015;Database=NEXUS_DW;UserID=user;Password=pass;" 
       providerName="Sap.Data.Hana" />
</connectionStrings>
```

**Required NuGet Packages (API)**
- Microsoft.AspNet.WebApi.Owin
- Microsoft.Owin.Security.Cookies
- Microsoft.Owin.Cors
- System.Data.SqlClient (current)
- Sap.Data.Hana (future)

**Required npm Packages (Studio)**
- react, react-dom
- chart.js
- chartjs-chart-waterfall
- chartjs-chart-treemap  
- chartjs-chart-matrix
- chartjs-chart-box-and-violin-plot
- vite, @vitejs/plugin-react
- typescript, @types/react, @types/react-dom

---

**End of Analysis Document**