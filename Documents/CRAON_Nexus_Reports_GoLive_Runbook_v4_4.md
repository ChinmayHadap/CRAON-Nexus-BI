# CRAON Nexus Reports — Go-Live Runbook v4.4 + Seeds
**Date:** January 6, 2026  
**Version:** 4.4 + Tailored Seeds Package  
**Deployment Time:** 60-90 minutes  
**Target:** Production-Ready Deployment in One Pass

---

## 🎯 Go-Live Overview

This runbook deploys **CRAON Nexus Reports v4.4 + Tailored Seeds** as a complete, production-ready enterprise reporting platform. The deployment includes auto-discovery of existing stored procedures, curated business reports, and enterprise security with RLS.

**Deployment Phases:**
1. **Preflight (60-90 min)** - Database, API, Studio setup
2. **Smoke Tests (15 min)** - Functional verification
3. **Security Hardening (Day-1)** - Production security
4. **Acceptance Sign-off** - Go/No-Go decision

---

## 📋 Pre-Deployment Checklist

### Prerequisites Verification
- [ ] SQL Server 2016+ instance accessible
- [ ] ASP.NET 4.5+ Web API hosting environment (IIS/IIS Express)
- [ ] Node.js 18+ for React build
- [ ] Visual Studio 2019+ or VS Code with C# extension
- [ ] EPPlus NuGet package available
- [ ] Existing `rpt.sp_*` stored procedures in target database

### Environment Preparation
- [ ] Database backup completed
- [ ] IIS application pool configured
- [ ] SSL certificate installed (production)
- [ ] Identity provider (OIDC) configured (if applicable)
- [ ] Network connectivity verified (DB ↔ API ↔ Studio)

---

## 🚀 Phase 1: Go-Live Preflight (60-90 minutes)

### 1.1 Database Setup (20-30 minutes)

**Execute DDL Scripts in Order:**
```sql
-- 1. Core Configuration Schema
USE NEXUS_DW;
GO
EXEC('ddl/01_cfg_core.sql');     -- Dataset, ReportDef, Dashboard tables
EXEC('ddl/02_security.sql');     -- RoleMap, RLS tables  
EXEC('ddl/03_logging.sql');      -- ReportRun audit table

-- 2. Tailored Seeds (Production Data)
EXEC('ddl/seeds/10_autoregister_datasets_reports.sql');  -- Auto-discover rpt.sp_*
EXEC('ddl/seeds/20_seed_reports_curated.sql');           -- Sales/Purchase/GST reports
EXEC('ddl/seeds/30_seed_rolemap_and_rls_examples.sql');  -- RLS security examples
```

**Quick Verification Checks:**
```sql
-- Verify auto-registration worked
SELECT COUNT(*) AS DatasetCount FROM cfg.Dataset; 
-- Expected: ≥ your rpt.sp_* procedure count

-- Verify reports created
SELECT COUNT(*) AS ReportCount FROM cfg.ReportDef; 
-- Expected: ≥ Dataset count (some datasets have multiple report views)

-- Verify role mappings
SELECT ExternalClaim, AppRole, Notes FROM cfg.RoleMap;
-- Expected: Finance/Sales/Branch/GSTIN rows present

-- Verify RLS filters
SELECT AppRole, FilterJson, Notes FROM cfg.RLS;
-- Expected: GSTIN/Branch filter examples present

-- Verify curated reports
SELECT Title, Category, Mode FROM cfg.ReportDef WHERE Category IN ('Sales','Purchase','GST');
-- Expected: Sales Register, Purchase Register, GSTR-1, GSTR-2B reports
```

### 1.2 API Configuration (15-20 minutes)

**Connection String Setup:**
```xml
<!-- web.config -->
<connectionStrings>
  <add name="NexusWarehouse" 
       connectionString="Server=your-server;Database=NEXUS_DW;Integrated Security=true;" 
       providerName="System.Data.SqlClient" />
</connectionStrings>
```

**Authentication Configuration (Choose One):**

**Option A: OIDC (Production):**
```xml
<appSettings>
  <add key="OIDC:Authority" value="https://your-identity-provider" />
  <add key="OIDC:ClientId" value="craon-nexus-reports" />
  <add key="OIDC:ClientSecret" value="your-client-secret" />
  <add key="AuthMode" value="OIDC" />
</appSettings>
```

**Option B: DEV Mode (Pilot/Testing):**
```xml
<appSettings>
  <add key="AuthMode" value="DEV" />
</appSettings>
```

**RLS Configuration:**
```xml
<appSettings>
  <!-- Keep false initially if your SPs already enforce RLS -->
  <add key="RLS:Enabled" value="false" />
  <!-- Flip to true only as fallback for legacy SPs -->
</appSettings>
```

**EPPlus Configuration:**
```xml
<!-- Ensure EPPlus NuGet package is installed -->
<packages>
  <package id="EPPlus" version="6.2.10" targetFramework="net45" />
</packages>
```

### 1.3 Studio Build & Deployment (15-20 minutes)

**React Build Process:**
```bash
# Navigate to studio directory
cd CRAON_Nexus_AllInOne_v4_4/studio

# Install dependencies (includes react-grid-layout, echarts)
npm install

# Verify key dependencies
npm list react-grid-layout echarts chart.js

# Production build
npm run build
# Output: dist/ folder ready for IIS deployment
```

**IIS Deployment:**
```bash
# Copy build output to IIS site
xcopy /E /Y dist\* C:\inetpub\wwwroot\craon-nexus\app\

# Verify static files deployed
dir C:\inetpub\wwwroot\craon-nexus\app\
# Expected: index.html, assets/, etc.
```

### 1.4 Export System Verification (5-10 minutes)

**EPPlus Verification:**
```csharp
// Verify EPPlus is available in API project
using OfficeOpenXml;

// Check web.config has EPPlus reference
<runtime>
  <assemblyBinding xmlns="urn:schemas-microsoft-com:asm.v1">
    <dependentAssembly>
      <assemblyIdentity name="EPPlus" />
      <bindingRedirect oldVersion="0.0.0.0-6.2.10.0" newVersion="6.2.10.0" />
    </dependentAssembly>
  </assemblyBinding>
</runtime>
```

**Export Endpoints Test:**
```bash
# Test CSV export endpoint
curl -X POST "https://your-api/api/reports/sp_sales_register/export?fmt=csv" 
     -H "Content-Type: application/json" 
     -d '{"Page":1,"PageSize":100}'

# Test XLSX export endpoint  
curl -X POST "https://your-api/api/reports/sp_sales_register/export?fmt=xlsx"
     -H "Content-Type: application/json"
     -d '{"Page":1,"PageSize":100}'
```

---

## 🧪 Phase 2: Smoke Tests (15 minutes)

### 2.1 Authentication Verification (5 minutes)

**API Authentication Test:**
```bash
# Test authentication endpoint
GET https://your-api/api/auth/me
# Expected Response:
{
  "userName": "admin",
  "roles": ["Finance", "Admin"],
  "claims": [...]
}
```

**Studio Authentication Test:**
- [ ] Navigate to https://your-site/app/
- [ ] Login screen appears (OIDC) or DEV login form
- [ ] Successful login shows main navigation
- [ ] All tabs visible: Reports, Dashboards, Dashboard Builder, Datasets, Admin

### 2.2 Catalog Verification (5 minutes)

**Dataset Auto-Registration Test:**
```bash
# Verify datasets endpoint
GET https://your-api/api/datasets
# Expected: All rpt.sp_* procedures listed with auto-generated names
```

**Reports Catalog Test:**
```bash
# Verify reports endpoint with RBAC filtering
GET https://your-api/api/reports
# Expected: Curated reports visible based on user roles
```

**Studio Catalog Test:**
- [ ] Navigate to Reports tab
- [ ] See categories: Sales, Purchase, GST, General
- [ ] Curated reports visible: Sales Register, Purchase Register, GSTR-1, etc.
- [ ] Click on report opens viewer interface

### 2.3 Report Execution & Export (5 minutes)

**Report Execution Test:**
```bash
# Test sales register execution
POST https://your-api/api/reports/sp_sales_register/run
Content-Type: application/json
{
  "FromDate": "2025-04-01",
  "ToDate": "2025-04-30",
  "Page": 1,
  "PageSize": 100
}
# Expected: Data rows returned with proper structure
```

**Export Functionality Test:**
```bash
# Test XLSX export
POST https://your-api/api/reports/sp_sales_register/export?fmt=xlsx
Content-Type: application/json
{
  "FromDate": "2025-04-01", 
  "ToDate": "2025-04-30",
  "Page": 1,
  "PageSize": 1000
}
# Expected: Excel file download with proper headers
```

**Studio Export Test:**
- [ ] Open Sales Register report
- [ ] Set date range: Apr 1-30, 2025
- [ ] Click Export → CSV (downloads correctly)
- [ ] Click Export → XLSX (downloads correctly)
- [ ] Verify file contents match expected data

---

## 🔒 Phase 3: Security Hardening (Day-1 Essentials)

### 3.1 RLS Verification (Critical)

**Role-Based Access Test:**
```sql
-- Test user with Branch:PUNE role
EXEC rpt.sp_sales_register 
  @FromDate = '2025-04-01',
  @ToDate = '2025-04-30',
  @UserRoles = 'Branch:PUNE';
-- Expected: Only PUNE branch data returned

-- Test Finance role (unrestricted)
EXEC rpt.sp_sales_register 
  @FromDate = '2025-04-01',
  @ToDate = '2025-04-30', 
  @UserRoles = 'Finance';
-- Expected: All branch data returned
```

**Audit Trail Verification:**
```sql
-- Check audit logging
SELECT TOP 20 
  ProcName, UserName, Roles, DurationMs, RowCount, StartedAt
FROM log.ReportRun 
ORDER BY StartedAt DESC;
-- Expected: Recent executions logged with user/role details
```

### 3.2 Identity Provider Mapping

**Production Role Mapping:**
```sql
-- Map your organization's IdP groups to app roles
INSERT INTO cfg.RoleMap(ExternalClaim, AppRole, Notes) VALUES
('Group:YourFinanceTeam', 'Finance', 'Finance department full access'),
('Group:YourSalesTeam', 'Sales', 'Sales team branch-restricted access'),
('Group:YourPuneBranch', 'Branch:PUNE', 'Pune branch users'),
('Group:YourMumbaiGSTIN', 'GSTIN:27ABCDE1234F1Z5', 'Mumbai GSTIN users');
```

### 3.3 Stored Procedure RLS Updates

**Priority Procedures for RLS Enhancement:**
```sql
-- Update key procedures to accept RLS parameters
ALTER PROCEDURE rpt.sp_sales_register
  @FromDate DATE = NULL,
  @ToDate DATE = NULL,
  @Page INT = 1,
  @PageSize INT = 100,
  @UserName NVARCHAR(200) = NULL,    -- ADD THIS
  @UserRoles NVARCHAR(MAX) = NULL,   -- ADD THIS
  @GSTIN NVARCHAR(15) = NULL,        -- ADD THIS
  @BranchCode NVARCHAR(50) = NULL    -- ADD THIS
AS
BEGIN
  -- Implement RLS filtering per documentation guide
  -- See: docs/RLS_HowTo_Preferred_SP_Enforcement.md
END
```

### 3.4 Production Security Settings

**IIS Security Configuration:**
```xml
<!-- web.config security settings -->
<system.web>
  <httpCookies requireSSL="true" sameSite="Strict" />
  <compilation debug="false" targetFramework="4.5" />
  <customErrors mode="On" defaultRedirect="~/Error" />
</system.web>

<system.webServer>
  <httpProtocol>
    <customHeaders>
      <add name="X-Frame-Options" value="DENY" />
      <add name="X-Content-Type-Options" value="nosniff" />
      <add name="Strict-Transport-Security" value="max-age=31536000" />
    </customHeaders>
  </httpProtocol>
</system.webServer>
```

**Authentication Hardening:**
```xml
<!-- Disable DEV auth in production -->
<appSettings>
  <add key="AuthMode" value="OIDC" />
  <!-- Remove or comment out DEV mode -->
  <!-- <add key="AuthMode" value="DEV" /> -->
</appSettings>
```

---

## 📊 Phase 4: Performance Checklist

### 4.1 Database Performance

**Index Verification:**
```sql
-- Ensure key indexes exist on reporting tables
CREATE NONCLUSTERED INDEX IX_SalesData_DocDate_GSTIN_Branch 
ON dbo.SalesData (DocDate, GSTIN, BranchCode) 
INCLUDE (DocTotal, TaxAmount);

CREATE NONCLUSTERED INDEX IX_PurchaseData_DocDate_GSTIN_Branch
ON dbo.PurchaseData (DocDate, GSTIN, BranchCode)
INCLUDE (DocTotal, TaxAmount);
```

**Stored Procedure Performance:**
```sql
-- Verify all report SPs have proper pagination
-- Pattern: ORDER BY + OFFSET/FETCH NEXT
SELECT 
  ROUTINE_NAME,
  ROUTINE_DEFINITION
FROM INFORMATION_SCHEMA.ROUTINES 
WHERE ROUTINE_SCHEMA = 'rpt' 
  AND ROUTINE_DEFINITION LIKE '%OFFSET%'
  AND ROUTINE_DEFINITION LIKE '%FETCH NEXT%';
```

### 4.2 Application Performance

**Report Size Limits:**
- Keep viewer pages ≤ 10,000 rows
- Use export functionality for bulk data
- Implement proper pagination in all stored procedures

**Performance Monitoring:**
```sql
-- Monitor slow queries via audit log
SELECT 
  ProcName,
  AVG(DurationMs) as AvgDurationMs,
  MAX(DurationMs) as MaxDurationMs,
  COUNT(*) as ExecutionCount
FROM log.ReportRun
WHERE StartedAt >= DATEADD(day, -7, GETDATE())
GROUP BY ProcName
ORDER BY AvgDurationMs DESC;
```

---

## 🇮🇳 Phase 5: India-Specific Configuration

### 5.1 Multi-Company Setup

**Tenant Configuration (if applicable):**
```sql
-- Add TenantId to core tables if running multi-company
ALTER TABLE cfg.Dataset ADD TenantId INT NULL;
ALTER TABLE cfg.ReportDef ADD TenantId INT NULL;
ALTER TABLE cfg.Dashboard ADD TenantId INT NULL;

-- Update existing records with default tenant
UPDATE cfg.Dataset SET TenantId = 1 WHERE TenantId IS NULL;
UPDATE cfg.ReportDef SET TenantId = 1 WHERE TenantId IS NULL;
UPDATE cfg.Dashboard SET TenantId = 1 WHERE TenantId IS NULL;
```

### 5.2 GST Compliance Verification

**Curated GST Reports Verification:**
```sql
-- Verify GST reports are properly configured
SELECT 
  r.Title,
  r.Category,
  r.ViewRoles,
  d.ProcName
FROM cfg.ReportDef r
JOIN cfg.Dataset d ON d.DatasetId = r.DatasetId
WHERE r.Category = 'GST'
ORDER BY r.Title;

-- Expected Reports:
-- B2B Summary (State-wise) - Finance,Tax roles
-- ITC Eligible vs Ineligible - Finance,Tax roles  
-- HSN Summary (Table) - Finance,Tax,Audit roles
```

**GST Role Access Configuration:**
```sql
-- Update ViewRoles for GST reports based on your organization
UPDATE cfg.ReportDef 
SET ViewRoles = 'Finance,Tax,ComplianceTeam'
WHERE Category = 'GST';
```

---

## 🔄 Rollback Plan

### Emergency Rollback Procedure

**Database Rollback:**
```sql
-- 1. Restore database from pre-deployment backup
RESTORE DATABASE NEXUS_DW FROM DISK = 'C:\Backup\NEXUS_DW_PreDeployment.bak'
WITH REPLACE, NORECOVERY;

-- 2. Or selective rollback of configuration tables only
DELETE FROM cfg.RLS;
DELETE FROM cfg.RoleMap;  
DELETE FROM cfg.ReportDef;
DELETE FROM cfg.Dataset;
DELETE FROM cfg.Dashboard;
-- Then restore cfg.* tables from backup
```

**Application Rollback:**
```bash
# API & Studio are stateless - revert by swapping IIS site folder
xcopy /E /Y C:\Backup\PreviousVersion\* C:\inetpub\wwwroot\craon-nexus\

# Restart IIS application pool
iisreset /restart
```

**Rollback Verification:**
- [ ] Previous version accessible
- [ ] Database connectivity restored
- [ ] No data loss in business tables
- [ ] Users can access previous functionality

---

## ✅ Acceptance Criteria & Sign-off

### Go-Live Acceptance Checklist

**Authentication & Authorization:**
- [ ] ✅ Auth & RBAC verified (Finance vs Branch role access)
- [ ] ✅ OIDC integration working (or DEV mode for pilot)
- [ ] ✅ Role mappings configured for organization
- [ ] ✅ User roles properly extracted from IdP claims

**Data & Reports:**
- [ ] ✅ Seeds discovered your rpt.sp_* procedures and created runnable reports
- [ ] ✅ Curated reports functional (Sales, Purchase, GST categories)
- [ ] ✅ Auto-registration created appropriate report categories
- [ ] ✅ Report data matches expected business logic

**Export & Integration:**
- [ ] ✅ Exports (CSV/XLSX) correct for Apr-2025 sample data
- [ ] ✅ Export file formats and content verified
- [ ] ✅ Large dataset exports complete successfully
- [ ] ✅ Print-ready PDF pages functional

**Security & Compliance:**
- [ ] ✅ RLS holds under restricted role (Branch users see only branch data)
- [ ] ✅ Audit rows written with username/roles/duration
- [ ] ✅ Multi-company GSTIN isolation working (if applicable)
- [ ] ✅ Production security settings applied

**Performance & Reliability:**
- [ ] ✅ Report execution times acceptable (< 10 seconds for standard reports)
- [ ] ✅ Dashboard builder responsive (< 3 seconds load time)
- [ ] ✅ Export operations complete within reasonable time
- [ ] ✅ Database indexes optimized for reporting queries

**Business Continuity:**
- [ ] ✅ Backups + restore test passes
- [ ] ✅ Rollback procedure tested and documented
- [ ] ✅ Monitoring and alerting configured
- [ ] ✅ Support procedures documented

### Final Sign-off

**Technical Sign-off:**
- [ ] Database Administrator: Schema and performance approved
- [ ] System Administrator: Infrastructure and security approved  
- [ ] Application Owner: Functionality and integration approved

**Business Sign-off:**
- [ ] Finance Team: GST reports and compliance features approved
- [ ] Sales Team: Sales reporting and branch access approved
- [ ] IT Security: Authentication and RLS controls approved

**Go-Live Decision:**
- [ ] ✅ **GO** - All acceptance criteria met, proceed with production
- [ ] ❌ **NO-GO** - Issues identified, rollback and remediate

---

## 📞 Day-2 Support & Enhancements

### Immediate Post-Deployment (Week 1)

**Monitoring & Optimization:**
- Monitor log.ReportRun for performance issues
- Add missing indexes based on slow query analysis
- Fine-tune RLS filters based on user feedback
- Optimize report pagination and caching

**User Enablement:**
- Conduct dashboard builder training sessions
- Create business-specific dashboard templates
- Document custom report creation procedures
- Establish user support procedures

### Optional Enhancements (Month 1)

**Advanced Features:**
```xml
<!-- Enable RLS fallback for legacy SPs -->
<add key="RLS:Enabled" value="true" />

<!-- Add result caching for heavy reports -->
<!-- Implement in cfg.ReportDef.LayoutJson: {"cacheSeconds": 300} -->
```

**Additional Integrations:**
- Global date slicer implementation
- Scheduled report delivery
- Mobile-responsive dashboard optimization
- Advanced chart customization options

---

**🎉 Deployment Complete - CRAON Nexus Reports v4.4 + Seeds Production Ready!**

---

**End of Go-Live Runbook**