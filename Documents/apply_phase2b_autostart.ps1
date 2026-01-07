<#
.SYNOPSIS
  Apply CRAON Nexus Phase 2B patch (v4.5.0) and auto-start both API and Studio.

.PARAMETER ProjectRoot
  Path to your CRAON Nexus project root (contains 'api' and 'studio' folders).

.PARAMETER PatchZipPath
  Path to CRAON_Nexus_Phase2B_Patch.zip (default: alongside this script).

.PARAMETER ApiPort
  API port to use (default 4000). If taken, the script attempts to free it.

.PARAMETER StudioPort
  Studio port to use (default 5173). If taken, the script will auto-pick a free port in 5173-5199.

.PARAMETER OpenBrowser
  Open the Studio URL in the default browser (default: $true).

.EXAMPLE
  powershell -ExecutionPolicy Bypass -File .\apply_phase2b_autostart.ps1 `
    -ProjectRoot "C:\work\craon-nexus" `
    -PatchZipPath ".\CRAON_Nexus_Phase2B_Patch.zip" `
    -ApiPort 4000 -StudioPort 5173 -OpenBrowser:$true
#>

param(
  [Parameter(Mandatory=$true)]
  [string]$ProjectRoot,

  [Parameter(Mandatory=$false)]
  [string]$PatchZipPath = "$(Split-Path -Parent $MyInvocation.MyCommand.Path)\CRAON_Nexus_Phase2B_Patch.zip",

  [Parameter(Mandatory=$false)]
  [int]$ApiPort = 4000,

  [Parameter(Mandatory=$false)]
  [int]$StudioPort = 5173,

  [Parameter(Mandatory=$false)]
  [bool]$OpenBrowser = $true
)

$ErrorActionPreference = "Stop"

function Write-Info($m){ Write-Host "[INFO] $m" -ForegroundColor Cyan }
function Write-Ok($m){ Write-Host "[ OK ] $m" -ForegroundColor Green }
function Write-Warn($m){ Write-Host "[WARN] $m" -ForegroundColor Yellow }
function Write-Err($m){ Write-Host "[ERR ] $m" -ForegroundColor Red }

function Test-ListeningPort([int]$port){
  try {
    $c = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue
    return ($c -ne $null)
  } catch { return $false }
}

function Find-FreePort([int]$start=5173,[int]$end=5199){
  for($p=$start; $p -le $end; $p++){
    if(-not (Test-ListeningPort $p)){ return $p }
  }
  return $null
}

function Backup-IfExists($path){
  if(Test-Path $path){
    $ts = Get-Date -Format "yyyyMMdd_HHmmss"
    $bak = "$path.$ts.bak"
    Copy-Item $path $bak -Force -Recurse
    Write-Info "Backed up: $path -> $bak"
  }
}

if(-not (Test-Path $ProjectRoot)){ Write-Err "ProjectRoot not found: $ProjectRoot"; exit 1 }
if(-not (Test-Path $PatchZipPath)){ Write-Err "Patch zip not found: $PatchZipPath"; exit 1 }

$apiDir    = Join-Path $ProjectRoot "api"
$studioDir = Join-Path $ProjectRoot "studio"
if(-not (Test-Path $apiDir)){ Write-Err "Missing 'api' directory at $apiDir"; exit 1 }
if(-not (Test-Path $studioDir)){ Write-Err "Missing 'studio' directory at $studioDir"; exit 1 }

# Extract patch
$tempDir = Join-Path $env:TEMP ("nexus_phase2b_" + [guid]::NewGuid())
New-Item -ItemType Directory -Path $tempDir | Out-Null
Write-Info "Extracting patch to: $tempDir"
Expand-Archive -Path $PatchZipPath -DestinationPath $tempDir -Force

# Free API port if listening
try{
  $conn = Get-NetTCPConnection -LocalPort $ApiPort -State Listen -ErrorAction SilentlyContinue | Select-Object -First 1
  if($conn -and $conn.OwningProcess){
    Write-Warn "Freeing API port $ApiPort (PID $($conn.OwningProcess))"
    Stop-Process -Id $conn.OwningProcess -Force -ErrorAction SilentlyContinue
    Start-Sleep -Seconds 1
  }
}catch{ Write-Warn "Could not free API port $ApiPort. Continuing." }

# Copy API index.js
$srcApiIndex = Join-Path $tempDir "api\index.js"
$dstApiIndex = Join-Path $apiDir  "index.js"
if(-not (Test-Path $srcApiIndex)){ Write-Err "api/index.js missing in patch"; exit 1 }
Backup-IfExists $dstApiIndex
Copy-Item $srcApiIndex $dstApiIndex -Force
Write-Ok "Applied API index.js"

# Copy Studio files
$srcStudio = Join-Path $tempDir "studio\src"
$dstStudio = Join-Path $studioDir "src"
$need = @(
  "components\SlicerBranch.jsx",
  "components\SlicerGSTIN.jsx",
  "components\SlicerDateRange.jsx",
  "pages\Reports.jsx",
  "pages\Dashboards.jsx"
)
foreach($rel in $need){
  $src = Join-Path $srcStudio $rel
  $dst = Join-Path $dstStudio $rel
  $dstDir = Split-Path -Parent $dst
  if(-not (Test-Path $src)){ Write-Err "Missing in patch: $rel"; exit 1 }
  if(-not (Test-Path $dstDir)){ New-Item -ItemType Directory -Path $dstDir | Out-Null }
  Backup-IfExists $dst
  Copy-Item $src $dst -Force
  Write-Ok "Applied Studio file: $rel"
}

# Ensure Studio .env
$envPath = Join-Path $studioDir ".env"
if(-not (Test-Path $envPath)){
  "VITE_API_BASE=http://localhost:$ApiPort" | Out-File -FilePath $envPath -Encoding utf8 -Force
  Write-Ok "Created Studio .env"
}else{
  $content = Get-Content $envPath -Raw
  if($content -notmatch "VITE_API_BASE"){
    Add-Content -Path $envPath -Value "VITE_API_BASE=http://localhost:$ApiPort"
    Write-Ok "Appended VITE_API_BASE to .env"
  }else{
    Write-Info ".env already contains VITE_API_BASE"
  }
}

# Install & start API
Push-Location $apiDir
try{
  Write-Info "Running npm install in API..."
  npm install | Out-Host
  Write-Info "Starting API on port $ApiPort..."
  $env:PORT = $ApiPort
  Start-Process -FilePath "npm" -ArgumentList "start" -WorkingDirectory $apiDir | Out-Null
  Write-Ok "API start initiated."
}catch{
  Write-Err "Failed to start API. Start manually: cd `"$apiDir`"; npm start"
}
Pop-Location

# Prepare Studio port
if(Test-ListeningPort $StudioPort){
  $free = Find-FreePort -start 5173 -end 5199
  if($free -eq $null){
    Write-Warn "No free Studio port in 5173-5199. Leaving as $StudioPort (may fail)."
  }else{
    Write-Warn "Studio port $StudioPort is busy. Using free port $free."
    $StudioPort = $free
  }
}

# Install & start Studio
Push-Location $studioDir
try{
  Write-Info "Running npm install in Studio..."
  npm install | Out-Host

  Write-Info "Starting Studio on port $StudioPort..."
  # Use Vite's --port override
  Start-Process -FilePath "npm" -ArgumentList @("run","dev","--","--port",$StudioPort) -WorkingDirectory $studioDir | Out-Null
  Write-Ok "Studio start initiated."
}catch{
  Write-Err "Failed to start Studio. Start manually: cd `"$studioDir`"; npm run dev -- --port $StudioPort"
}
Pop-Location

Start-Sleep -Seconds 2

# Open browser
if($OpenBrowser){
  $studioUrl = "http://localhost:{0}" -f $StudioPort
  Write-Info "Opening Studio at $studioUrl"
  Start-Process $studioUrl | Out-Null
}

Write-Ok "v4.5.0 applied. API => http://localhost:$ApiPort ; Studio => http://localhost:$StudioPort"