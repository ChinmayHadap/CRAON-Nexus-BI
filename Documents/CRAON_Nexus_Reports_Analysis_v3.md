# CRAON Nexus Reports — Technical Analysis Document
**Date:** January 5, 2026  
**Analyst:** KIRO Solutions Analyst  
**Version:** 3.0 (Analysis of StarterPack v3)  
**Source:** CRAON_Nexus_StarterPack_v3.zip

---

## 1. Executive Summary

**What This Repository Contains:**
CRAON Nexus Reports v3 is a metadata-driven reporting web application that renders stored procedure results as interactive tables, charts, KPIs, and dashboards. The v3 update includes significant server-side enhancements: execution logging, per-dataset timeouts, CSV export streaming, and seeded demo data. The system provides role-based authentication (Admin/ReportUser) and maintains database provider abstraction for future SAP HANA support.

**What It Does NOT Cover:**
- ETL/Data pipeline processing (explicitly out of scope)
- GST/e-invoice/e-way bill APIs (not included)
- Ad-hoc SQL query execution (only registered stored procedures)
- Real-time data streaming or complex data transformations
- Production-ready authentication (uses stub login)
- Complete report builder workflow (missing parameter editor and field mapper)

**Current Implementation Status:** 
Core infrastructure complete with v3 enhancements. API endpoints functional with logging and export. React UI operational with basic visualization support. Critical gaps remain in builder workflow and advanced chart types.

---

## 2. Artifacts Inventory

| Path | Type | Purpose |
|---|---|---|
| `README.md` | Documentation | v3 update notes and quickstart guide |
| `ddl/metadata_mssql.sql` | SQL DDL | Metadata schema definition (cfg.*) |
| `ddl/seed_report_bar.sql` | SQL DML | **NEW:** Demo dataset and bar chart report seed |
| `api/web.config` | XML Config | Connection strings and OWIN configuration |
| `api/App_Start.Startup.cs` | C# Config | OWIN startup with CORS and cookie auth |
| `api/Infrastructure/DbFactory.cs` | C# Infrastructure | Database provider abstraction layer |
| `api/Controllers/AuthController.cs` | C# Controller | Authentication endpoints (stub implementation) |
| `api/Controllers/BuilderController.cs` | C# Controller | Admin builder endpoints (proc listing, dataset creation) |
| `api/Controllers/ReportsController.cs` | C# Controller | **ENHANCED:** Report execution with logging and CSV export |
| `studio/package.json` | NPM Config | React dependencies with Chart.js plugins |
| `studio/vite.config.ts` | Build Config | Vite configuration for `/app/` base path |
| `studio/src/main.tsx` | React Entry | Application bootstrap |
| `studio/src/App.tsx` | React Component | Main application layout with auth guard |
| `studio/src/api/client.ts` | TypeScript API | **ENHANCED:** HTTP client with blob support |
| `studio/src/auth/LoginPage.tsx` | React Component | Authentication form |
| `studio/src/builder/ProcPicker.tsx` | React Component | Procedure selection (basic listing) |
| `studio/src/viewer/ReportRunner.tsx` | React Component | **ENHANCED:** Report execution with CSV export |
| `studio/src/visuals/registry.ts` | TypeScript Types | Chart type definitions and layout schema |
| `studio/src/visuals/ChartRenderer.tsx` | React Component | Chart.js integration with plugins |
| `studio/src/components/TableRenderer.tsx` | React Component | Data table display |
| `studio/src/visuals/KPI.tsx` | React Component | KPI visualization component |

---

## 3. Architecture Summary

```
┌─────────────────────┐    ┌──────────────────────┐    ┌─────────────────────┐
│   React Studio      │    │   ASP.NET Web API 2  │    │   SQL Server        │
│   (Vite + TS)       │◄──►│   (OWIN + DbFactory) │◄──►│   / SAP HANA        │
├─────────────────────┤    ├──────────────────────┤    ├─────────────────────┤
│ • LoginPage         │    │ • AuthController     │    │ • cfg.Dataset       │
│ • ProcPicker        │    │ • BuilderController  │    │ • cfg.DatasetParam  │
│ • ReportRunner      │    │ • ReportsController  │    │ • cfg.ReportDef     │
│ • ChartRenderer     │    │ • DbFactory          │    │ • cfg.ExecLog       │
│ • Export CSV        │    │ • ExecLog Write      │    │ • rpt.* procedures  │
│ • Visual Registry   │    │ • Timeout Enforce    │    │ • Seed demo data    │
└─────────────────────┘    └──────────────────────┘    └─────────────────────┘
        │                           │                           │
        │                           │                           │
    /app/ path                 Cookie Auth                DbProviderFactories
   (IIS hosting)           (Admin/ReportUser)           (Provider-agnostic)
```

**Key Architectural Components:**
- **Frontend:** React 18 + Vite + TypeScript, Chart.js with advanced plugins
- **Backend:** ASP.NET Web API 2 (.NET Framework 4.5) with OWIN middleware
- **Database:** Provider-agnostic via DbProviderFactories (SQL Server primary, HANA ready)
- **Authentication:** Cookie-based with role-based authorization
- **Hosting:** IIS/IIS Express, React SPA served at `/app/` path
- **Logging:** Comprehensive execution logging to cfg.ExecLog
- **Export:** Server-streamed CSV to handle large datasets

---

## 4. Data & Metadata Model

### cfg.Dataset
| Column | Type | Constraints | Purpose |
|---|---|---|---|
| DatasetId | INT IDENTITY | PRIMARY KEY | Unique dataset identifier |
| Name | NVARCHAR(200) | NOT NULL | Display name for dataset |
| ProcName | SYSNAME | NOT NULL | Stored procedure name (without schema) |
| TimeoutSec | INT | NOT NULL DEFAULT 60 | **v3:** Execution timeout in seconds |
| IsCompanyScoped | BIT | NOT NULL DEFAULT 1 | Whether requires @CompanyCode parameter |

### cfg.DatasetParam
| Column | Type | Constraints | Purpose |
|---|---|---|---|
| DatasetParamId | INT IDENTITY | PRIMARY KEY | Unique parameter identifier |
| DatasetId | INT | NOT NULL FK | Reference to parent dataset |
| ParamName | SYSNAME | NOT NULL | Parameter name (e.g., @FromDate) |
| DbType | NVARCHAR(30) | NOT NULL | Database type (DATE, NVARCHAR, INT) |
| IsRequired | BIT | NOT NULL DEFAULT 1 | Whether parameter is mandatory |
| UiControl | NVARCHAR(30) | NOT NULL | UI control type (DatePicker, TextBox, Dropdown) |
| UiSourceSql | NVARCHAR(MAX) | NULL | SQL for dropdown options |
| DefaultSource | NVARCHAR(30) | NULL | Default value source (@TODAY, @SESSION:CompanyCode) |

### cfg.ReportDef
| Column | Type | Constraints | Purpose |
|---|---|---|---|
| ReportId | INT IDENTITY | PRIMARY KEY | Unique report identifier |
| Title | NVARCHAR(200) | NOT NULL | Report display title |
| Category | NVARCHAR(100) | NULL | Report category for organization |
| Mode | NVARCHAR(20) | NOT NULL | Visualization mode (report, chart, dashboard) |
| DatasetId | INT | NULL FK | Reference to dataset |
| LayoutJson | NVARCHAR(MAX) | NOT NULL | Complete report configuration as JSON |
| IsActive | BIT | NOT NULL DEFAULT 1 | Whether report is available |
| CreatedBy | NVARCHAR(100) | NOT NULL | User who created the report |
| CreatedAt | DATETIME2 | NOT NULL DEFAULT SYSUTCDATETIME() | Creation timestamp |

### cfg.ExecLog (**v3 Enhancement**)
| Column | Type | Constraints | Purpose |
|---|---|---|---|
| ExecId | BIGINT IDENTITY | PRIMARY KEY | Unique execution identifier |
| ReportId | INT | NULL | Reference to report (nullable) |
| DatasetId | INT | NULL | Reference to dataset (nullable) |
| RanBy | NVARCHAR(100) | NOT NULL | User who executed the report |
| RanAt | DATETIME2 | NOT NULL DEFAULT SYSUTCDATETIME() | Execution timestamp |
| ParamsJson | NVARCHAR(MAX) | NULL | Parameters used in JSON format |
| Rows | INT | NULL | Number of rows returned |
| DurationMs | INT | NULL | **v3:** Execution time in milliseconds |
| Status | NVARCHAR(20) | NOT NULL DEFAULT 'OK' | Execution status (OK, ERR) |
| ErrorMsg | NVARCHAR(MAX) | NULL | Error message if failed |

---

## 5. API Review

### Implemented Endpoints

| Method | Route | Controller | Purpose | Auth | v3 Status |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | AuthController | User authentication | None | ✅ Implemented |
| POST | `/api/auth/logout` | AuthController | User logout | None | ✅ Implemented |
| GET | `/api/builder/procs` | BuilderController | List rpt schema procedures | Admin | ✅ Implemented |
| POST | `/api/builder/datasets` | BuilderController | Create new dataset | Admin | ✅ Implemented |
| POST | `/api/reports/{procName}/run` | ReportsController | Execute stored procedure | Authorized | ✅ **Enhanced** |
| POST | `/api/reports/{procName}/export` | ReportsController | CSV export with streaming | Authorized | ✅ **New in v3** |

### v3 API Enhancements

**ReportsController.Run() Enhancements:**
```csharp
// File: api/Controllers/ReportsController.cs, Line 20-65
// 1. Per-dataset timeout enforcement
using (var meta = DbFactory.CreateWarehouseConnection()) {
  var mc = meta.CreateCommand();
  mc.CommandText = @"SELECT TOP 1 DatasetId, TimeoutSec FROM cfg.Dataset WHERE ProcName = @p";
  // ... timeout applied to cmd.CommandTimeout = timeout;
}

// 2. Execution logging with performance metrics
var sw = System.Diagnostics.Stopwatch.StartNew();
// ... execute procedure ...
sw.Stop();
await WriteExecLog(null, datasetId, User?.Identity?.Name ?? "anonymous", 
                   req, dt.Rows.Count, (int)sw.ElapsedMilliseconds, "OK", null);
```

**New CSV Export Endpoint:**
```csharp
// File: api/Controllers/ReportsController.cs, Line 67-95
[HttpPost, Route("{procName}/export")]
public async Task<HttpResponseMessage> Export(string procName, [FromBody] ReportRunRequest req)
{
  // Server-streamed CSV using PushStreamContent
  response.Content = new PushStreamContent(async (stream, content, ctx) => {
    using (var rdr = await cmd.ExecuteReaderAsync())
    using (var w = new System.IO.StreamWriter(stream)) {
      // Stream CSV directly without loading into memory
    }
  }, "text/csv");
}
```

### Missing Endpoints (Per Spec)
- `GET /api/builder/datasets/{id}/params/discover` - Parameter discovery
- Report definition CRUD operations (GET, PUT, DELETE)
- Parameter configuration endpoints
- Report catalog/search endpoints

### Authentication & Authorization
- **Implementation:** OWIN cookie authentication in `App_Start.Startup.cs`
- **Roles:** Admin (builder access), ReportUser (viewer access)
- **Current State:** Stub implementation with hardcoded admin/admin credentials
- **Security:** Controller-level `[Authorize(Roles="Admin")]` attributes

### Provider Abstraction
- **DbFactory Pattern:** `api/Infrastructure/DbFactory.cs` uses `DbProviderFactories`
- **Current Provider:** `System.Data.SqlClient` for SQL Server
- **Future Ready:** Can switch to `Sap.Data.Hana` by changing connection string provider
- **Connection:** `NexusWarehouse` connection string in `web.config`

---

## 6. UI Review

### Current React Architecture
```
studio/src/
├── main.tsx              # Application entry point
├── App.tsx               # Main layout with auth guard
├── api/client.ts         # HTTP client (enhanced with blob support)
├── auth/LoginPage.tsx    # Authentication form
├── builder/ProcPicker.tsx # Procedure listing (basic)
├── viewer/ReportRunner.tsx # Report execution (enhanced with export)
├── visuals/
│   ├── registry.ts       # Chart type definitions
│   ├── ChartRenderer.tsx # Chart.js integration
│   └── KPI.tsx          # KPI component
└── components/TableRenderer.tsx # Data table display
```

### Implemented UI Features

**Authentication Flow:**
- Login form with pre-filled admin/admin credentials
- Cookie-based session management
- Auth guard protecting main application

**Builder Interface (Partial):**
- **ProcPicker:** Lists available `rpt.*` procedures from API
- **Missing:** Parameter editor, field mapper, visualization selector, save functionality

**Viewer Interface:**
- **ReportRunner:** Hardcoded execution of `sp_sales_register`
- **Visualization Modes:** Table, Chart, KPI, Progress, Bullet
- **Chart Types:** Line, Bar, Pie, Waterfall, Treemap, Heatmap (Matrix)
- **Export:** **v3 NEW** - CSV export button with blob download

**Visual Registry:**
- **Type Definitions:** Complete ChartType enum with 22+ visualization types
- **Layout Schema:** LayoutJson interface for report configuration
- **Chart.js Integration:** Core charts + plugins for advanced types

### v3 UI Enhancements

**Enhanced ReportRunner:**
```typescript
// File: studio/src/viewer/ReportRunner.tsx, Line 25-35
async function exportCsv(){
  setStatus('Exporting...');
  const blob=await apiBlob('/api/reports/sp_sales_register/export', {
    method:'POST', headers:{'Content-Type':'application/json'},
    body: JSON.stringify({ companyCode:'MIL', fromDate:'2025-04-01', toDate:'2025-04-30' })
  });
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a'); a.href=url; a.download='sp_sales_register.csv'; a.click();
}
```

**Enhanced API Client:**
```typescript
// File: studio/src/api/client.ts, Line 2
export async function apiBlob(path:string, opts:RequestInit={}){
  const res=await fetch(path,{credentials:'include',...opts});
  if(!res.ok) throw new Error(await res.text());
  return res.blob();
}
```

### Missing UI Features (Critical Gaps)
- **Parameter Editor:** No dynamic parameter configuration UI
- **Field Mapper:** No column-to-visualization field mapping interface
- **Complete Builder Workflow:** Missing VizSelector and Save functionality
- **Report Catalog:** No report browsing/search interface for viewers
- **Dashboard Mode:** No multi-widget dashboard editor
- **Print View:** No print-friendly formatting
- **Advanced Chart Configuration:** Limited chart options and formatting

### Chart Plugin Integration
```json
// File: studio/package.json dependencies
"chart.js": "^4.4.1",
"chartjs-chart-box-and-violin-plot": "^4.2.0",
"chartjs-chart-matrix": "^2.1.1", 
"chartjs-chart-treemap": "^2.3.1",
"chartjs-chart-waterfall": "^4.3.0"
```

---

## 7. Stored Procedure Contract

### Standard Parameter Contract
Based on `ddl/seed_report_bar.sql` and ReportsController implementation:

**Required Parameters:**
- `@CompanyCode NVARCHAR(20)` - Company/tenant identifier
- `@FromDate DATE` - Start date for date range queries  
- `@ToDate DATE` - End date for date range queries

**Optional Parameters:**
- `@BPCode NVARCHAR(50)` - Business partner filter
- `@Page INT` - Page number for pagination (default: 1)
- `@PageSize INT` - Records per page (default: 100)

**Alternative Parameters:**
- `@AsOfDate DATE` - Point-in-time date for snapshot queries

### Expected Column Mappings

**Current Implementation (from seed data):**
```json
// File: ddl/seed_report_bar.sql, Line 25-29
{
  "mode": "chart",
  "chartType": "bar", 
  "mappings": { "category": "PostingDate", "value": "GrossAmount" },
  "options": { "stacked": false, "valueFormat": "₹#,##0.00", "dateFormat": "yyyy-MM-dd" }
}
```

**Chart Type Mapping Requirements:**
- **Table:** Any columns (no specific mapping required)
- **Bar/Line/Area:** `category` (x-axis), `value` (y-axis), optional `series`
- **Pie/Donut:** `category` (labels), `value` (sizes)
- **KPI/Progress/Bullet:** `value` (primary metric), optional `target`, `min`, `max`
- **Waterfall:** `step` (categories), `deltaValue` (changes), optional `isSubtotal`
- **Treemap:** `node` (labels), `value` (sizes), optional `parent` (hierarchy)
- **Scatter/Bubble:** `x`, `y` coordinates, optional `size` (bubble), `series`
- **Heatmap:** `xBin`, `yBin` (grid coordinates), `value` (intensity)
- **Box Plot:** `group`, `min`, `q1`, `median`, `q3`, `max`

### Pagination Implementation
```csharp
// File: api/Controllers/ReportsController.cs, Line 45-46
if (req.Page <= 0) req.Page = 1; 
if (req.PageSize <= 0) req.PageSize = 100;
Add(cmd, "@Page", req.Page); 
Add(cmd, "@PageSize", req.PageSize);
```

**SQL Server:** Uses `OFFSET/FETCH` syntax
**SAP HANA:** Uses `LIMIT/OFFSET` syntax (future implementation)

---

## 8. Verification of v3 Features

### ✅ ExecLog Write Implementation
**Location:** `api/Controllers/ReportsController.cs`, Line 97-115
```csharp
private async Task WriteExecLog(int? reportId, int? datasetId, string ranBy, 
                               ReportRunRequest req, int rows, int ms, string status, string err)
{
  cmd.CommandText = @"INSERT INTO cfg.ExecLog (ReportId, DatasetId, RanBy, ParamsJson, Rows, DurationMs, Status, ErrorMsg)
                      VALUES (@r,@d,@u,@p,@rows,@ms,@st,@e)";
  var pj = Newtonsoft.Json.JsonConvert.SerializeObject(req);
  // ... parameters added and executed
}
```
**Verification:** ✅ Every report execution writes to cfg.ExecLog with performance metrics

### ✅ Per-Dataset TimeoutSec Enforcement  
**Location:** `api/Controllers/ReportsController.cs`, Line 25-35
```csharp
using (var meta = DbFactory.CreateWarehouseConnection()) {
  var mc = meta.CreateCommand();
  mc.CommandText = @"SELECT TOP 1 DatasetId, TimeoutSec FROM cfg.Dataset WHERE ProcName = @p";
  // ... read timeout value ...
  timeout = r.IsDBNull(1) ? 60 : Convert.ToInt32(r.GetValue(1));
}
// ... later applied to command ...
cmd.CommandTimeout = timeout;
```
**Verification:** ✅ Timeout retrieved from cfg.Dataset and applied to stored procedure execution

### ✅ CSV Export Endpoint
**Location:** `api/Controllers/ReportsController.cs`, Line 67-95
```csharp
[HttpPost, Route("{procName}/export")]
public async Task<HttpResponseMessage> Export(string procName, [FromBody] ReportRunRequest req)
{
  response.Content = new PushStreamContent(async (stream, content, ctx) => {
    using (var rdr = await cmd.ExecuteReaderAsync())
    using (var w = new System.IO.StreamWriter(stream)) {
      // Headers
      for (int i = 0; i < rdr.FieldCount; i++) {
        if (i > 0) w.Write(",");
        w.Write(rdr.GetName(i));
      }
      // Data rows with CSV escaping
      while (await rdr.ReadAsync()) { /* ... */ }
    }
  }, "text/csv");
}
```
**Verification:** ✅ Server-streamed CSV export with proper escaping and content disposition

### ✅ Seeded Demo Data
**Location:** `ddl/seed_report_bar.sql`
- ✅ Creates demo dataset for `sp_sales_register`
- ✅ Configures parameters with UI controls and defaults
- ✅ Creates bar chart report definition with field mappings
- ✅ Idempotent script (safe to run multiple times)

---

## 9. Performance & Security Notes

### Performance Implementation

**Timeout Management:**
- Per-dataset timeout configuration in `cfg.Dataset.TimeoutSec`
- Default 60-second timeout with database-driven override
- Applied to `SqlCommand.CommandTimeout` property

**Streaming Export:**
- `PushStreamContent` for server-side streaming
- No memory buffering of large result sets
- Direct reader-to-stream CSV writing

**Pagination Support:**
- Client-side pagination parameters (`@Page`, `@PageSize`)
- Default page size: 100 records
- Stored procedure contract supports `OFFSET/FETCH`

**Database Provider Abstraction:**
- `DbProviderFactories` pattern for provider switching
- Connection pooling via .NET Framework defaults
- Parameterized queries prevent SQL injection

### Security Implementation

**Authentication & Authorization:**
```csharp
// File: api/Controllers/BuilderController.cs, Line 8
[Authorize(Roles="Admin")]
[RoutePrefix("api/builder")]

// File: api/Controllers/ReportsController.cs, Line 8  
[Authorize]
[RoutePrefix("api/reports")]
```

**Input Validation:**
```csharp
// File: api/Controllers/ReportsController.cs, Line 15-16
if (string.IsNullOrWhiteSpace(procName) || !procName.StartsWith("sp_"))
  return BadRequest("Invalid procedure name");
```

**SQL Injection Prevention:**
- All database calls use parameterized queries
- `DbCommand.CreateParameter()` for all user inputs
- No dynamic SQL construction

**Schema Allow-List:**
```csharp
// File: api/Controllers/BuilderController.cs, Line 17-19
cmd.CommandText = @"SELECT SPECIFIC_NAME FROM INFORMATION_SCHEMA.ROUTINES
                    WHERE ROUTINE_SCHEMA='rpt' AND ROUTINE_TYPE='PROCEDURE'";
```

### Security Gaps
- **Stub Authentication:** Hardcoded admin/admin credentials
- **No Rate Limiting:** Missing request throttling
- **No HTTPS Enforcement:** Development configuration only
- **Limited Input Validation:** Basic procedure name validation only
- **No Audit Trail:** ExecLog exists but no security event logging

---

## 10. Gaps & Risks

### Critical Implementation Gaps

**1. Missing Parameter Editor UI**
- **Impact:** Cannot configure dynamic parameters for reports
- **Location:** No implementation in `studio/src/builder/`
- **Risk:** Phase-1 DoD blocker - admin workflow incomplete

**2. Missing Field Mapper Component**  
- **Impact:** Cannot map stored procedure columns to chart fields
- **Location:** No field mapping interface implemented
- **Risk:** Charts limited to hardcoded mappings only

**3. Incomplete Builder Workflow**
- **Impact:** No end-to-end report creation process
- **Missing:** VizSelector, FieldMapper, Save functionality
- **Risk:** Admin users cannot create new reports

**4. Missing Report Catalog**
- **Impact:** No way for users to browse/search available reports
- **Location:** No catalog interface in `studio/src/viewer/`
- **Risk:** Poor user experience for report discovery

### Medium-Risk Gaps

**5. Limited Chart Type Coverage**
- **Implemented:** 6 of 22+ specified chart types
- **Missing:** Area, Spline, Column, Stacked, Combo, Donut, Funnel, Scatter, Bubble, Histogram, Box Plot
- **Risk:** Limited visualization options

**6. No Dashboard Mode**
- **Impact:** Cannot create multi-widget dashboards
- **Schema:** LayoutJson supports widgets array but no UI
- **Risk:** Advanced reporting scenarios not supported

**7. Authentication Upgrade Required**
- **Current:** Stub login with hardcoded credentials
- **Risk:** Not production-ready, no user management

### Low-Risk Gaps

**8. Missing Print View**
- **Impact:** No print-friendly report formatting
- **Risk:** Limited report sharing options

**9. No Advanced Chart Configuration**
- **Impact:** Limited chart customization options
- **Risk:** Basic visualization capabilities only

**10. Missing Performance Monitoring**
- **Impact:** No SLA tracking or alerting
- **Risk:** Performance issues may go undetected

---

## 11. Setup & Smoke Test

### Prerequisites
- SQL Server instance (local or remote)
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
-- Execute: ddl/metadata_mssql.sql

-- 3. (Optional) Seed demo data  
-- Execute: ddl/seed_report_bar.sql

-- 4. Create sample stored procedure (if needed)
-- Execute sample SP from external files
```

### API Setup
```bash
# 1. Navigate to API directory
cd CRAON_Nexus_StarterPack_v3/api

# 2. Update web.config connection string
# Modify NexusWarehouse connection string:
# Server=YOUR_SERVER;Database=NEXUS_DW;Trusted_Connection=True;

# 3. Build and run in Visual Studio
# Open solution and press F5
# Or use IIS Express directly
```

### Studio Setup  
```bash
# 1. Navigate to Studio directory
cd CRAON_Nexus_StarterPack_v3/studio

# 2. Install dependencies
npm install

# 3. Development mode
npm run dev
# Serves at http://localhost:5173

# 4. Production build
npm run build
# Output to dist/ folder

# 5. Deploy to IIS
# Copy dist/ contents to IIS wwwroot/app/ folder
```

### Smoke Test Checklist

**Database Connectivity:**
- [ ] API can connect to NEXUS_DW database
- [ ] cfg.* tables exist and are accessible
- [ ] Sample stored procedure `rpt.sp_sales_register` exists

**Authentication:**
- [ ] Can access login page at `/`
- [ ] Can login with admin/admin credentials  
- [ ] Redirected to main interface after login
- [ ] Auth cookie persists across requests

**Builder Interface:**
- [ ] ProcPicker displays available procedures
- [ ] Can see `sp_sales_register` in procedure list
- [ ] API endpoint `/api/builder/procs` returns data

**Report Execution:**
- [ ] ReportRunner can execute sample procedure
- [ ] Returns synthetic data (30 rows expected)
- [ ] Table view displays data correctly
- [ ] Chart view renders bar chart
- [ ] Status shows "OK" after execution

**Export Functionality (v3):**
- [ ] Export CSV button is visible
- [ ] Clicking export downloads CSV file
- [ ] CSV contains proper headers and data
- [ ] File downloads as `sp_sales_register.csv`

**Execution Logging (v3):**
- [ ] Check cfg.ExecLog table has entries after report runs
- [ ] Log entries contain: user, timestamp, parameters, row count, duration
- [ ] Both successful and failed executions are logged

**Performance (v3):**
- [ ] Report execution completes within timeout (60s default)
- [ ] Timeout is enforced from cfg.Dataset.TimeoutSec
- [ ] Large exports stream without memory issues

### Expected Results
- **Login:** Successful authentication with admin/admin
- **Procedure List:** Shows `sp_sales_register` and any other rpt.* procedures
- **Report Execution:** Returns 30 synthetic sales records
- **Chart Rendering:** Bar chart showing GrossAmount by PostingDate
- **CSV Export:** Downloads complete dataset as CSV file
- **Performance:** Initial execution < 3 seconds, export < 10 seconds
- **Logging:** cfg.ExecLog entries created for each execution

---

## 12. Recommended Next Steps

### Phase 1: Critical Builder Workflow (Priority 1-4)

**1. Implement Parameter Editor UI Component**
- **Location:** `studio/src/builder/ParamEditor.tsx`
- **Requirements:** Dynamic form generation based on cfg.DatasetParam
- **UI Controls:** DatePicker, TextBox, Dropdown with UiSourceSql support
- **Defaults:** Support for @TODAY, @MONTH_START, @SESSION:CompanyCode, Static values
- **Validation:** Required field validation and type checking

**2. Create Field Mapper Component**
- **Location:** `studio/src/builder/FieldMapper.tsx`  
- **Requirements:** Column-to-visualization field mapping interface
- **Features:** Drag-drop or dropdown mapping for category/value/series fields
- **Validation:** Ensure required fields are mapped for selected chart type
- **Preview:** Live preview of chart with mapped fields

**3. Build Complete Builder Workflow**
- **Location:** `studio/src/builder/ReportBuilder.tsx`
- **Flow:** ProcPicker → ParamEditor → VizSelector → FieldMapper → Save
- **State Management:** Wizard-style navigation with validation at each step
- **Save:** POST to new endpoint `/api/builder/reports` to create cfg.ReportDef
- **Integration:** Wire existing components into cohesive workflow

**4. Implement Report Catalog Interface**
- **Location:** `studio/src/viewer/ReportCatalog.tsx`
- **Features:** Browse, search, and filter available reports
- **API:** New endpoint `/api/reports` to list cfg.ReportDef entries
- **Categories:** Group reports by category, show favorites
- **Launch:** Click to open report in ReportRunner with pre-configured parameters

### Phase 2: Enhanced Visualization (Priority 5-7)

**5. Complete Chart Type Implementation**
- **Missing Types:** Area, Spline, Column, Stacked, 100% Stacked, Combo, Donut, Funnel, Scatter, Bubble, Histogram, Box Plot
- **Location:** Enhance `studio/src/visuals/ChartRenderer.tsx`
- **Chart.js:** Leverage existing plugins and add missing configurations
- **Field Mapping:** Update registry.ts with field requirements for each type

**6. Add Dashboard Mode Support**
- **Location:** `studio/src/viewer/Dashboard.tsx`
- **Features:** Multi-widget grid layout with drag-drop positioning
- **Widgets:** Support multiple reports/charts in single view
- **Layout:** Save/load dashboard configurations in cfg.ReportDef.LayoutJson
- **Responsive:** Grid system that adapts to screen size

**7. Implement Print View**
- **Location:** `studio/src/viewer/PrintView.tsx`
- **Features:** Print-friendly formatting for reports and dashboards
- **CSS:** Print-specific styles with page breaks and sizing
- **Export:** PDF generation option (future enhancement)

### Phase 3: Production Readiness (Priority 8-10)

**8. Upgrade Authentication System**
- **Replace:** Stub login with proper user management
- **Options:** ASP.NET Identity 2, OIDC integration, or custom user store
- **Features:** User registration, password reset, role management
- **Security:** Password policies, account lockout, audit logging

**9. Add Performance Monitoring**
- **Metrics:** Track P95 response times, error rates, usage patterns
- **Alerting:** Email/Teams notifications for failures or performance degradation
- **Dashboard:** Admin interface for monitoring system health
- **SLA:** Enforce P95 ≤ 3s target with automated alerts

**10. Security Hardening**
- **Input Validation:** Comprehensive parameter validation and sanitization
- **Rate Limiting:** Request throttling to prevent abuse
- **HTTPS:** Enforce SSL/TLS in production configuration
- **Audit Logging:** Security event logging beyond execution logs
- **Penetration Testing:** Security assessment and vulnerability remediation

---

## 13. Appendix A: Endpoint Contract Table

| Method | Route | Request Schema | Response Schema | Auth | Status |
|---|---|---|---|---|---|
| POST | `/api/auth/login` | `{username: string, password: string}` | `{username: string, roles: string[]}` | None | ✅ |
| POST | `/api/auth/logout` | `{}` | `{}` | None | ✅ |
| GET | `/api/builder/procs` | None | `string[]` | Admin | ✅ |
| POST | `/api/builder/datasets` | `{name: string, procName: string, timeoutSec: number, isCompanyScoped: boolean}` | `{datasetId: number}` | Admin | ✅ |
| POST | `/api/reports/{procName}/run` | `{companyCode: string, fromDate: date, toDate: date, bpCode?: string, page: number, pageSize: number}` | `{rows: DataTable}` | User | ✅ |
| POST | `/api/reports/{procName}/export` | `{companyCode: string, fromDate: date, toDate: date, bpCode?: string}` | `Stream (text/csv)` | User | ✅ |
| GET | `/api/builder/datasets/{id}/params/discover` | None | `Parameter[]` | Admin | ❌ |
| GET | `/api/reports` | `{category?: string, search?: string}` | `ReportDef[]` | User | ❌ |
| POST | `/api/builder/reports` | `{title: string, category: string, mode: string, datasetId: number, layoutJson: object}` | `{reportId: number}` | Admin | ❌ |

---

## 14. Appendix B: Visuals & Required Column Mappings

| Chart Type | Required Fields | Optional Fields | Implementation Status | Chart.js Type |
|---|---|---|---|---|
| Table | any columns | - | ✅ Complete | N/A |
| Pivot | rowField, colField, value | - | ❌ Missing | N/A |
| KPI | value | target, min, max, thresholds | ✅ Basic | Custom Component |
| Progress | value | min, max | ✅ Basic | Custom Component |
| Bullet | value | target, min, max, thresholds | ✅ Basic | Custom Component |
| Line | category, value | series | ✅ Complete | 'line' |
| Area | category, value | series | ❌ Missing | 'line' (fill: true) |
| Spline | category, value | series | ❌ Missing | 'line' (tension: 0.4) |
| Bar | category, value | series | ✅ Complete | 'bar' |
| Column | category, value | series | ❌ Missing | 'bar' (indexAxis: 'y') |
| Stacked | category, value | series | ❌ Missing | 'bar' (stacked: true) |
| 100% Stacked | category, value | series | ❌ Missing | 'bar' (stacked: true, scales normalized) |
| Combo | category, valueBar, valueLine | - | ❌ Missing | Mixed chart |
| Pie | category, value | - | ✅ Complete | 'pie' |
| Donut | category, value | - | ❌ Missing | 'doughnut' |
| Waterfall | step, deltaValue | isSubtotal | 🔄 Plugin Available | 'waterfall' |
| Funnel | stage, value | - | ❌ Missing | Custom/Plugin |
| Treemap | node, value | parent | 🔄 Plugin Available | 'treemap' |
| Scatter | x, y | series | ❌ Missing | 'scatter' |
| Bubble | x, y, size | series | ❌ Missing | 'bubble' |
| Heatmap | xBin, yBin, value | - | 🔄 Plugin Available | 'matrix' |
| Histogram | value OR binLabel, count | - | ❌ Missing | 'bar' (binned data) |
| Box Plot | group, min, q1, median, q3, max | - | 🔄 Plugin Available | 'boxplot' |

---

## 15. Appendix C: Build/Run Commands & Environment Keys

### API Build Commands
```bash
# Visual Studio
# Open CRAON_Nexus_StarterPack_v3/api/ folder in Visual Studio
# Press F5 to build and run with IIS Express

# MSBuild (command line)
cd CRAON_Nexus_StarterPack_v3/api
msbuild /p:Configuration=Release /p:Platform="Any CPU"

# IIS Express (manual)
"C:\Program Files\IIS Express\iisexpress.exe" /path:C:\path\to\api /port:8080
```

### Studio Build Commands
```bash
# Development server
cd CRAON_Nexus_StarterPack_v3/studio
npm install
npm run dev          # Vite dev server on http://localhost:5173

# Production build  
npm run build        # Output to dist/ folder
npm run preview      # Preview production build locally

# Static file serving (for testing)
npx serve dist -s    # Serve built files with SPA fallback
```

### Environment Configuration

**API Configuration (web.config):**
```xml
<connectionStrings>
  <!-- SQL Server -->
  <add name="NexusWarehouse" 
       connectionString="Server=localhost;Database=NEXUS_DW;Trusted_Connection=True;" 
       providerName="System.Data.SqlClient" />
       
  <!-- SAP HANA (future) -->
  <add name="NexusWarehouse" 
       connectionString="Server=hana-server:30015;Database=NEXUS_DW;UserID=user;Password=pass;" 
       providerName="Sap.Data.Hana" />
</connectionStrings>

<appSettings>
  <add key="owin:AppStartup" value="Nexus.Api.Startup" />
</appSettings>
```

**Required NuGet Packages:**
```xml
<packages>
  <package id="Microsoft.AspNet.WebApi.Owin" version="5.2.9" />
  <package id="Microsoft.Owin.Security.Cookies" version="4.2.2" />
  <package id="Microsoft.Owin.Cors" version="4.2.2" />
  <package id="Newtonsoft.Json" version="13.0.3" />
  <package id="System.Data.SqlClient" version="4.8.5" />
  <!-- Future: Sap.Data.Hana -->
</packages>
```

**Studio Dependencies (package.json):**
```json
{
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0", 
    "chart.js": "^4.4.1",
    "chartjs-chart-box-and-violin-plot": "^4.2.0",
    "chartjs-chart-matrix": "^2.1.1",
    "chartjs-chart-treemap": "^2.3.1", 
    "chartjs-chart-waterfall": "^4.3.0"
  },
  "devDependencies": {
    "@types/react": "^18.2.39",
    "@types/react-dom": "^18.2.17",
    "typescript": "^5.4.0",
    "vite": "^5.0.8",
    "@vitejs/plugin-react": "^4.2.0"
  }
}
```

**IIS Deployment:**
```xml
<!-- web.config for React SPA (in dist folder) -->
<?xml version="1.0" encoding="utf-8"?>
<configuration>
  <system.webServer>
    <rewrite>
      <rules>
        <rule name="React Routes" stopProcessing="true">
          <match url=".*" />
          <conditions logicalGrouping="MatchAll">
            <add input="{REQUEST_FILENAME}" matchType="IsFile" negate="true" />
            <add input="{REQUEST_FILENAME}" matchType="IsDirectory" negate="true" />
          </conditions>
          <action type="Rewrite" url="/app/" />
        </rule>
      </rules>
    </rewrite>
  </system.webServer>
</configuration>
```

---

## Assumptions Made During Analysis

1. **Database Schema:** Assumes `rpt` schema exists with stored procedures following the contract
2. **IIS Hosting:** Assumes IIS/IIS Express hosting environment for both API and Studio
3. **Network Configuration:** Assumes API and Studio can communicate on same domain/port
4. **Chart.js Compatibility:** Assumes all required plugins work together without conflicts
5. **Browser Support:** Assumes modern browsers with ES2020+ support
6. **SQL Server Version:** Assumes SQL Server 2012+ for OFFSET/FETCH pagination support
7. **Development Environment:** Assumes Visual Studio 2019+ and Node.js 18+ available
8. **Security Context:** Assumes development/testing environment (not production-hardened)

---

**End of Analysis Document**

## Top 10 Actions to Hit Phase-1 DoD

1. **Implement Parameter Editor UI** - Create dynamic parameter configuration interface
2. **Build Field Mapper Component** - Enable column-to-visualization field mapping
3. **Complete Builder Workflow** - Connect all builder components into cohesive flow
4. **Create Report Catalog Interface** - Build viewer interface for report browsing
5. **Add Missing Chart Types** - Implement Area, Spline, Combo, Funnel, Scatter, Bubble, Histogram
6. **Implement Dashboard Mode** - Multi-widget dashboard grid editor
7. **Add Print View Support** - Print-friendly report formatting
8. **Upgrade Authentication** - Replace stub login with proper user management
9. **Add Performance Monitoring** - SLA tracking and alerting system
10. **Security Hardening** - Input validation, rate limiting, HTTPS enforcement