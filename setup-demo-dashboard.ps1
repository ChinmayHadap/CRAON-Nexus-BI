# CRAON Nexus BI - Dashboard Demo Setup Script
# Creates a test dashboard with sample reports and widgets

$API_BASE = "http://localhost:4000"

Write-Host "Creating Demo Dashboard for Live Tiles..." -ForegroundColor Cyan
Write-Host ""

# Step 1: Create a test dashboard
Write-Host "Step 1: Creating dashboard..." -ForegroundColor Yellow
$dashboardBody = @{
    name = "Sales Overview Dashboard"
} | ConvertTo-Json

$dashboardResponse = Invoke-RestMethod -Uri "$API_BASE/api/dashboards" -Method POST -Body $dashboardBody -ContentType "application/json"

$dashboardId = $dashboardResponse.id
Write-Host "  Dashboard created: ID = $dashboardId" -ForegroundColor Green
Write-Host ""

# Step 2: Create sample saved reports
Write-Host "Step 2: Creating saved reports..." -ForegroundColor Yellow

# Report 1: Sales by Branch (Bar Chart)
$report1 = Invoke-RestMethod -Uri "$API_BASE/api/reports/saved" -Method POST -ContentType "application/json" -Body (@{
    name = "Sales by Branch Q4 2025"
    proc = "sp_sales_by_branch"
    params = @{ FromDate = "2025-10-01"; ToDate = "2025-12-31"; GSTIN = "" }
    chart = "bar"
} | ConvertTo-Json)
Write-Host "  Report 1: $($report1.name) (ID: $($report1.id))" -ForegroundColor Green

# Report 2: Sales by Day (Line Chart)
$report2 = Invoke-RestMethod -Uri "$API_BASE/api/reports/saved" -Method POST -ContentType "application/json" -Body (@{
    name = "Daily Sales Trend Dec 2025"
    proc = "sp_sales_by_day"
    params = @{ FromDate = "2025-12-01"; ToDate = "2025-12-31"; GSTIN = ""; BranchCode = "" }
    chart = "line"
} | ConvertTo-Json)
Write-Host "  Report 2: $($report2.name) (ID: $($report2.id))" -ForegroundColor Green

# Report 3: Sales Register (Table)
$report3 = Invoke-RestMethod -Uri "$API_BASE/api/reports/saved" -Method POST -ContentType "application/json" -Body (@{
    name = "Recent Sales Register"
    proc = "sp_sales_register"
    params = @{ FromDate = "2025-12-15"; ToDate = "2025-12-31"; GSTIN = ""; BranchCode = "PUNE" }
    chart = "table"
} | ConvertTo-Json)
Write-Host "  Report 3: $($report3.name) (ID: $($report3.id))" -ForegroundColor Green

# Report 4: Sales by Branch (Pie Chart)
$report4 = Invoke-RestMethod -Uri "$API_BASE/api/reports/saved" -Method POST -ContentType "application/json" -Body (@{
    name = "Branch Distribution (Pie)"
    proc = "sp_sales_by_branch"
    params = @{ FromDate = "2025-12-01"; ToDate = "2025-12-31"; GSTIN = "" }
    chart = "pie"
} | ConvertTo-Json)
Write-Host "  Report 4: $($report4.name) (ID: $($report4.id))" -ForegroundColor Green
Write-Host ""

# Step 3: Add widgets to dashboard
Write-Host "Step 3: Adding widgets to dashboard..." -ForegroundColor Yellow

$widget1 = Invoke-RestMethod -Uri "$API_BASE/api/dashboards/$dashboardId/widgets" -Method POST -ContentType "application/json" -Body (@{
    report_id = $report1.id
    layout = @{ x = 0; y = 0; w = 6; h = 4 }
} | ConvertTo-Json)
Write-Host "  Widget 1: Bar Chart (WID: $($widget1.wid))" -ForegroundColor Green

$widget2 = Invoke-RestMethod -Uri "$API_BASE/api/dashboards/$dashboardId/widgets" -Method POST -ContentType "application/json" -Body (@{
    report_id = $report2.id
    layout = @{ x = 6; y = 0; w = 6; h = 4 }
} | ConvertTo-Json)
Write-Host "  Widget 2: Line Chart (WID: $($widget2.wid))" -ForegroundColor Green

$widget3 = Invoke-RestMethod -Uri "$API_BASE/api/dashboards/$dashboardId/widgets" -Method POST -ContentType "application/json" -Body (@{
    report_id = $report3.id
    layout = @{ x = 0; y = 4; w = 6; h = 4 }
} | ConvertTo-Json)
Write-Host "  Widget 3: Table View (WID: $($widget3.wid))" -ForegroundColor Green

$widget4 = Invoke-RestMethod -Uri "$API_BASE/api/dashboards/$dashboardId/widgets" -Method POST -ContentType "application/json" -Body (@{
    report_id = $report4.id
    layout = @{ x = 6; y = 4; w = 6; h = 4 }
} | ConvertTo-Json)
Write-Host "  Widget 4: Pie Chart (WID: $($widget4.wid))" -ForegroundColor Green
Write-Host ""

# Step 4: Test the dashboard data endpoint
Write-Host "Step 4: Testing dashboard data endpoint..." -ForegroundColor Yellow
$testUrl = "$API_BASE/api/dashboards/$dashboardId/data?fromDate=2025-12-01&toDate=2025-12-31"
$dashboardData = Invoke-RestMethod -Uri $testUrl

Write-Host "  Dashboard data fetched successfully!" -ForegroundColor Green
Write-Host "  - Dashboard: $($dashboardData.name)" -ForegroundColor White
Write-Host "  - Tiles: $($dashboardData.tiles.Count)" -ForegroundColor White
Write-Host ""

foreach ($tile in $dashboardData.tiles) {
    Write-Host "    * $($tile.title) ($($tile.visualType))" -ForegroundColor Cyan
}

Write-Host ""
Write-Host "Demo Dashboard Setup Complete!" -ForegroundColor Green
Write-Host ""
Write-Host "Next Steps:" -ForegroundColor Yellow
Write-Host "  1. Open http://localhost:5173 in your browser" -ForegroundColor White
Write-Host "  2. Click on 'Dashboards' tab" -ForegroundColor White
Write-Host "  3. Select 'Sales Overview Dashboard'" -ForegroundColor White
Write-Host "  4. You should see 4 live tiles with charts!" -ForegroundColor White
Write-Host ""
Write-Host "Dashboard ID: $dashboardId" -ForegroundColor Magenta
