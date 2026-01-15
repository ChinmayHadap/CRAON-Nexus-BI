# Stop and restart API server to load new folder routes
Write-Host "Stopping API server on port 4000..." -ForegroundColor Yellow

# Find and kill process on port 4000
$process = Get-NetTCPConnection -LocalPort 4000 -ErrorAction SilentlyContinue | Select-Object -ExpandProperty OwningProcess -First 1
if ($process) {
    Stop-Process -Id $process -Force
    Write-Host "Stopped process $process" -ForegroundColor Green
    Start-Sleep -Seconds 2
}
else {
    Write-Host "No process found on port 4000" -ForegroundColor Yellow
}

# Start API server
Write-Host "Starting API server..." -ForegroundColor Cyan
Set-Location "e:\Backup\CRAON Nexus Reporting Tool\craon-nexus-reports\api"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start"

Write-Host "`nWaiting for server to start..." -ForegroundColor Cyan
Start-Sleep -Seconds 3

# Test folder endpoint
Write-Host "`nTesting /api/folders endpoint..." -ForegroundColor Cyan
try {
    $response = Invoke-RestMethod -Uri "http://localhost:4000/api/folders"
    Write-Host "SUCCESS! Folder API working!" -ForegroundColor Green
    Write-Host "Response: $($response | ConvertTo-Json -Depth 2)" -ForegroundColor White
}
catch {
    Write-Host "ERROR: $($_.Exception.Message)" -ForegroundColor Red
    Write-Host "Server may still be starting. Try accessing http://localhost:5173/reports in your browser." -ForegroundColor Yellow
}
