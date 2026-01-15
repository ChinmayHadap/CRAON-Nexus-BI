# Restart both API and Studio servers

# Stop existing processes
Write-Host "Stopping existing servers..." -ForegroundColor Yellow
$apiProcess = Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1
if ($apiProcess) { Stop-Process -Id $apiProcess -Force; Write-Host "Stopped API (4000)" -ForegroundColor Green }

$studioProcess = Get-NetTCPConnection -LocalPort 5173 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1
if ($studioProcess) { Stop-Process -Id $studioProcess -Force; Write-Host "Stopped Studio (5173)" -ForegroundColor Green }

Start-Sleep -Seconds 2

# Start API
Write-Host "Starting API..." -ForegroundColor Cyan
Set-Location "e:\Backup\CRAON Nexus Reporting Tool\craon-nexus-reports\api"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start"
Start-Sleep -Seconds 5

# Start Studio
Write-Host "Starting Studio..." -ForegroundColor Cyan
Set-Location "e:\Backup\CRAON Nexus Reporting Tool\craon-nexus-reports\studio"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm run dev -- --port 5173 --host"
Start-Sleep -Seconds 5

Write-Host "Servers restarted! Access http://localhost:5173" -ForegroundColor Green
