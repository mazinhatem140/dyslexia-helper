$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Url = "http://127.0.0.1:8001/"
$HealthUrl = "http://127.0.0.1:8001/api/v1/health"

function Test-ServerReady {
    try {
        $resp = Invoke-WebRequest -Uri $HealthUrl -UseBasicParsing -TimeoutSec 2
        return ($resp.StatusCode -eq 200)
    } catch {
        return $false
    }
}

# Build frontend only if dist is missing
$DistIndex = Join-Path $Root "frontend\dist\index.html"
if (-not (Test-Path $DistIndex)) {
    Write-Host "Building Dyslexia Helper frontend (first run)..." -ForegroundColor Cyan
    Push-Location (Join-Path $Root "frontend")
    try {
        & npm.cmd run build
        if ($LASTEXITCODE -ne 0) { throw "Frontend build failed." }
    } finally {
        Pop-Location
    }
}

# If already running, just open the browser
if (Test-ServerReady) {
    Start-Process $Url
    exit 0
}

Write-Host "Starting Dyslexia Helper server..." -ForegroundColor Green
$BackendDir = Join-Path $Root "backend"
$PythonExe = Join-Path $BackendDir ".venv\Scripts\python.exe"
$proc = Start-Process -FilePath $PythonExe `
    -ArgumentList "-m", "uvicorn", "app.main:app", "--host", "127.0.0.1", "--port", "8001" `
    -WorkingDirectory $BackendDir `
    -WindowStyle Minimized `
    -PassThru

# Wait until the server is ready before opening the browser
for ($i = 0; $i -lt 30; $i++) {
    if ($proc.HasExited) {
        Write-Host "Server exited unexpectedly (code $($proc.ExitCode))." -ForegroundColor Red
        exit 1
    }
    if (Test-ServerReady) {
        Start-Process $Url
        Write-Host "Dyslexia Helper is running at $Url" -ForegroundColor Green
        exit 0
    }
    Start-Sleep -Milliseconds 300
}

Start-Process $Url
