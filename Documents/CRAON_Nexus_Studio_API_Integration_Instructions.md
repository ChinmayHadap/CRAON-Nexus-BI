# CRAON Nexus Studio + API Integration - Running Instructions

## Overview
The Kiro Studio (`craon-nexus-studio/`) has been successfully integrated with the CRAON Nexus Demo API to provide real data connectivity and functionality.

## What Was Implemented

### 1. Environment Configuration
- **File**: `craon-nexus-studio/.env`
- **Content**: `VITE_API_BASE=http://localhost:4000`
- **Purpose**: Configures API base URL for different environments

### 2. API Helper Library
- **File**: `craon-nexus-studio/src/lib/apiBase.ts`
- **Functions**:
  - `apiUrl(endpoint)` - Builds full API URLs
  - `apiFetch(endpoint, options)` - Fetch wrapper with headers
  - `apiJson(endpoint, options)` - JSON response helper
- **Headers**: Automatically adds `x-user-roles: Finance,Branch:PUNE` for demo

### 3. Vite Proxy Configuration
- **File**: `craon-nexus-studio/vite.config.ts`
- **Added**: Proxy configuration to forward `/api/*` to `localhost:4000`
- **Benefit**: Avoids CORS issues during development

### 4. Updated Components

#### ReportBuilder (`src/pages/ReportBuilder.tsx`)
- **Real API Integration**: Fetches datasets from `/api/datasets`
- **Live Report Generation**: Calls `/api/reports/{proc}/run` with parameters
- **Export Functionality**: Downloads CSV/XLSX via `/api/reports/{proc}/export`
- **Error Handling**: User-friendly error messages for API failures
- **Loading States**: Shows "Running report..." during API calls
- **Data Display**: Renders actual data in responsive table format

#### DatasetsPage (`src/pages/DatasetsPage.tsx`)
- **Dataset Listing**: Shows all available stored procedures from API
- **Parameter Display**: Lists required parameters for each dataset
- **Interactive Cards**: Hover effects and action buttons

#### ReportsPage (`src/pages/ReportsPage.tsx`)
- **Navigation**: Added "Create New Report" button linking to ReportBuilder

## Running the Applications

### Step 1: Start the API Server
```bash
cd craon-nexus-complete
npm install
npm start
```
**API will be available at**: `http://localhost:4000`

### Step 2: Start the Studio
```bash
cd craon-nexus-studio
npm install
npm run dev
```
**Studio will be available at**: `http://localhost:3000`

## Testing the Integration

### 1. Verify API Connection
- Open Studio at `http://localhost:3000`
- Navigate to **Datasets** - should show 3 datasets from API
- Check browser console for any errors

### 2. Test Report Generation
- Navigate to **Reports** → **Create New Report**
- Select dataset (e.g., "Sales Register")
- Set date range (e.g., last 30 days)
- Set Branch: "PUNE"
- Click **Generate** - should show real data in table

### 3. Test Export Functionality
- After generating a report, click **Export CSV** or **Export XLSX**
- File should download with actual data

## API Endpoints Used

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/datasets` | GET | List available stored procedures |
| `/api/reports/{proc}/run` | POST | Execute report with parameters |
| `/api/reports/{proc}/export?fmt=csv\|xlsx` | POST | Export report data |

## Sample API Responses

### Datasets Response
```json
[
  {
    "name": "sp_sales_register",
    "title": "Sales Register", 
    "params": ["FromDate", "ToDate", "GSTIN", "BranchCode"]
  },
  {
    "name": "sp_sales_by_day",
    "title": "Sales by Day",
    "params": ["FromDate", "ToDate", "GSTIN", "BranchCode"] 
  },
  {
    "name": "sp_sales_by_branch",
    "title": "Sales by Branch",
    "params": ["FromDate", "ToDate", "GSTIN"]
  }
]
```

### Report Run Response
```json
{
  "rows": [
    {
      "DocDate": "2024-01-15",
      "DocNum": "INV-001",
      "CardName": "ABC Corp",
      "GSTIN": "27ABCDE1234F1Z5",
      "BranchCode": "PUNE",
      "DocTotal": 50000
    }
  ]
}
```

## Troubleshooting

### API Connection Issues
1. **Check API Server**: Ensure `localhost:4000` is running
2. **Check Console**: Look for CORS or network errors
3. **Verify Proxy**: Vite should proxy `/api/*` requests

### No Data Showing
1. **Check Date Range**: Ensure dates cover period with data
2. **Check Parameters**: GSTIN/Branch filters might be too restrictive
3. **Check API Response**: Use browser dev tools to inspect API calls

### Export Not Working
1. **Check API Response**: Verify export endpoint returns data
2. **Check Browser**: Some browsers block automatic downloads
3. **Check File Format**: Ensure CSV/XLSX format is supported

## Production Deployment

1. **Update Environment**: Change `VITE_API_BASE` to production API URL
2. **Build Studio**: Run `npm run build` in `craon-nexus-studio/`
3. **Deploy**: Upload `dist/` folder to web server
4. **Configure CORS**: Ensure API allows requests from Studio domain

---

**Status**: ✅ Complete - Studio successfully integrated with API  
**Ports**: API (4000), Studio (3000)  
**Authentication**: Demo mode with `Finance,Branch:PUNE` roles