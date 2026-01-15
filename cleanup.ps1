# Kill all Node.js processes forcefully
Write-Host "Stopping all Node.js processes..." -ForegroundColor Yellow
taskkill /F /IM node.exe /T
Write-Host "All Node processes stopped." -ForegroundColor Green
