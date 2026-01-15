# Force kill and restart API only (Studio seems fine)
Write-Host "Killing Node processes..." -ForegroundColor Yellow
taskkill /F /IM node.exe

Start-Sleep -Seconds 2

# Start API
Write-Host "Starting API..." -ForegroundColor Cyan
Set-Location "e:\Backup\CRAON Nexus Reporting Tool\craon-nexus-reports\api"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start"

Write-Host "API Restarted. Please reload the page." -ForegroundColor Green
