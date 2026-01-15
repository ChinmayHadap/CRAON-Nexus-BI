@echo off
echo Starting CRAON Nexus Reporting Tool...

echo Starting API Server (Port 4000)...
start "CRAON API" cmd /k "cd api && npm start"

echo Starting Studio Frontend (Port 5173)...
start "CRAON Studio" cmd /k "cd studio && npm run dev -- --port 5173 --host"

echo Servers are starting in new windows.
echo Please wait 10-15 seconds for them to initialize.
echo Then access http://localhost:5173
