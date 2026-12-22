# CRAON Nexus Reports

**Professional BI Reporting Platform with Dashboards and Saved Reports**

A modern business intelligence reporting application featuring ad-hoc SQL datasets, interactive visualizations, persistent dashboards, and role-based access control.

---

## Status (22 December 2026)

This repository is a snapshot of version 4.5.0 (Phase 2B), committed on 7 January 2026. It has not been updated since.

What is left to do here:

- **Phase 3 is not built in this repository.** The planned items are listed under "Phase 3 (Planned)" below: ad-hoc SQL datasets, a report builder wizard, live dashboard tiles, folders, more chart types and field formatting.
- **No automatic build or test run** is set up; the health checks below are run by hand.
- The repository has one commit, so it carries no change history.

## 🚀 Quick Start

### Prerequisites
- **Node.js** 18+ 
- **npm** 7+

### Start API Server
```bash
cd api
npm install
npm start
# API runs on http://localhost:4000
```

### Start Studio Frontend
```bash
cd studio
npm install

# Create .env file (first time only)
cp .env.example .env
# Verify VITE_API_BASE=http://localhost:4000 in .env

npm run dev -- --port 5173
# Studio runs on http://localhost:5173 (Vite default)
# Or use --port 3000 if you prefer
```

---

## ✅ Health Checks

Test the API endpoints:

```bash
curl http://localhost:4000/api/dashboards
curl http://localhost:4000/api/meta/branches
curl http://localhost:4000/api/meta/gstins
```

Expected: JSON responses with status 200 OK

---

## 📋 Features

### Phase 2B (Complete & Verified ✅)
- ✅ **Stored Procedure Datasets** - Execute pre-defined SQL procedures
- ✅ **Parameter UI** - Dynamic form generation for report parameters
- ✅ **Interactive Reports** - Table view with pagination & server-side sorting
- ✅ **Prebuilt Slicers** - Date range, Branch, GSTIN filters
- ✅ **Dashboards** - Create, save, and refresh dashboards
- ✅ **Export** - CSV and XLSX export for all reports
- ✅ **RBAC** - Role-based access control (Finance/Management/Branch)
- ✅ **RLS** - Row-level security patterns

### Phase 3 (Planned)
- 🔜 **Ad-hoc SQL Datasets** - Paste SQL queries to create datasets
- 🔜 **Unified Report Builder Wizard** - Streamlined 3-step report creation
- 🔜 **Live Dashboard Tiles** - Show actual visualizations on dashboards
- 🔜 **Folder Organization** - Hierarchical folder system for reports
- 🔜 **Extended Visuals** - Pie, Donut, Area, KPI cards
- 🔜 **Field Formatting** - Number/date formats, conditional colors

---

## 🏗️ Project Structure

```
craon-nexus-reports/
├── api/                    # Backend API (Express + SQLite/JSON)
│   ├── index.js           # Main server
│   ├── phase2b_routes.mjs # Dashboard/report persistence routes
│   ├── db/                # Database files
│   └── package.json
├── studio/                 # Frontend (React + TypeScript + Vite)
│   ├── src/
│   ├── public/
│   ├── .env               # API configuration
│   └── package.json
├── docs/                   # Documentation
├── Documents/              # Strategy & analysis documents
├── .gitignore
├── LICENSE
└── README.md
```

---

## 🔧 Configuration

### API Port
Default: `4000`

Change via environment variable:
```bash
PORT=5000 npm start
```

### Studio API Base
Edit `studio/.env`:
```env
VITE_API_BASE=http://localhost:4000
```

---

## 📊 API Endpoints

### Datasets
- `GET /api/datasets` - List all datasets

### Reports
- `POST /api/reports/:proc/run` - Execute report
- `POST /api/reports/:proc/export?fmt=csv|xlsx` - Export report
- `GET /api/reports/saved` - List saved reports
- `POST /api/reports/saved` - Save report

### Dashboards
- `GET /api/dashboards` - List dashboards
- `POST /api/dashboards` - Create dashboard
- `GET /api/dashboards/:id/widgets` - Get dashboard widgets

### Metadata
- `GET /api/meta/branches` - Branch list
- `GET /api/meta/gstins` - GSTIN list

---

## 🧪 Testing

### Run API Health Checks
```bash
cd api
npm start

# In another terminal
curl http://localhost:4000/api/dashboards
curl http://localhost:4000/api/meta/branches
```

### Test Dashboard Creation
1. Start Studio: `cd studio && npm run dev -- --port 5173`
2. Open http://localhost:5173
3. Navigate to **Reports** → Generate report
4. Save and Pin to Dashboard
5. Go to **Dashboards** - verify dashboard appears

---

## 🚢 Deployment

### Development
```bash
# Terminal 1 - API
cd api && npm run dev

# Terminal 2 - Studio
cd studio && npm run dev
```

### Production Build
```bash
# Build Studio
cd studio
npm run build
# Output: dist/

# Serve with static file server or deploy to hosting
```

---

## 📖 Documentation

- **Phase 2B Deployment Report**: `docs/phase2b_deployment_report.md`
- **Phase 3 Implementation Plan**: `docs/PHASE_3_PLAN.md`
- **UI Design Guide**: `docs/phase3_ui_design_guide.md`
- **Git Setup Guide**: `GIT_SETUP.md`

---

## 🛡️ Security

### RBAC Roles
- **Finance** - Full access to all datasets
- **Management** - Limited access (sales by day, sales by branch)
- **Branch:PUNE** - Branch-specific data only

### RLS Implementation
Row-level security enforced in stored procedures via user role headers.

---

## 📝 License

MIT License - see [LICENSE](LICENSE) file for details.

---

## 🤝 Contributing

This is an internal CRAON Solutions project. For questions or issues, contact the development team.

---

**Version:** 4.5.0 (Phase 2B Complete)  
**Last Updated:** January 7, 2026  
**Status:** ✅ Production Ready (Phase 2B), Phase 3 In Planning
