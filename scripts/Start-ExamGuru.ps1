$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path -Parent $PSScriptRoot
$deploymentPath = Join-Path $projectRoot 'deployment'
$envPath = Join-Path $deploymentPath '.env'

function New-Secret([int]$byteCount = 32) {
    $bytes = [byte[]]::new($byteCount)
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [Convert]::ToBase64String($bytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

Write-Host 'ExamGuru setup' -ForegroundColor Cyan
Write-Host ''

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Host 'Docker Desktop is required. Install it from https://www.docker.com/products/docker-desktop/ and run this launcher again.' -ForegroundColor Red
    exit 1
}

if (-not (docker info 2>$null)) {
    $dockerDesktop = Join-Path $env:ProgramFiles 'Docker\Docker\Docker Desktop.exe'
    if (Test-Path $dockerDesktop) {
        Write-Host 'Starting Docker Desktop. Waiting for its engine to become ready...' -ForegroundColor Yellow
        Start-Process -FilePath $dockerDesktop
        $engineReady = $false
        for ($attempt = 0; $attempt -lt 90; $attempt++) {
            docker info 2>$null | Out-Null
            if ($LASTEXITCODE -eq 0) { $engineReady = $true; break }
            Start-Sleep -Seconds 2
        }
        if (-not $engineReady) {
            Write-Host 'Docker Desktop did not become ready in time. Wait for it to finish starting, then run this launcher again.' -ForegroundColor Red
            exit 1
        }
    } else {
        Write-Host 'Docker is installed but not running. Start Docker Desktop, wait until it is ready, then run this launcher again.' -ForegroundColor Red
        exit 1
    }
}

$isFirstRun = -not (Test-Path $envPath)
$envContent = if ($isFirstRun) { '' } else { Get-Content $envPath -Raw }
$adminMatch = [regex]::Match($envContent, '(?m)^ADMIN_INITIAL_PASSWORD=(.*)$')
$adminPassword = if ($adminMatch.Success) { $adminMatch.Groups[1].Value.Trim() } else { New-Secret 24 }

if ($isFirstRun) {
    $envContent = "POSTGRES_PASSWORD=$(New-Secret 32)`nJWT_SIGNING_KEY=$(New-Secret 48)`n"
}

if (-not $adminMatch.Success) {
    $envContent = $envContent.TrimEnd() + "`nADMIN_INITIAL_PASSWORD=$adminPassword`n"
}

if ($isFirstRun -or -not $adminMatch.Success) {
    [System.IO.File]::WriteAllText($envPath, $envContent, [System.Text.UTF8Encoding]::new($false))
    Write-Host 'Saved private local configuration in deployment\.env.' -ForegroundColor Green
    Write-Host 'Initial administrator username: admin' -ForegroundColor Yellow
    Write-Host "Initial administrator password: $adminPassword" -ForegroundColor Yellow
    Write-Host 'Save this password. It will only be shown during first-time setup.' -ForegroundColor Yellow
    Write-Host ''
}

Push-Location $deploymentPath
try {
    docker compose up --build -d
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose could not start the ExamGuru services.' }
} finally {
    Pop-Location
}

Write-Host ''
Write-Host 'Waiting for ExamGuru to start...' -ForegroundColor Cyan
$ready = $false
for ($attempt = 0; $attempt -lt 60; $attempt++) {
    try {
        $response = Invoke-WebRequest -Uri 'http://localhost:8080/health/live' -TimeoutSec 2
        if ($response.StatusCode -eq 200) { $ready = $true; break }
    } catch { Start-Sleep -Seconds 2 }
}

if (-not $ready) {
    Write-Host 'The services started, but the API is not responding yet. Check Docker Desktop for service logs and run this launcher again when ready.' -ForegroundColor Yellow
    exit 1
}

Start-Process 'http://localhost:8081'
Start-Process 'http://localhost:8082'
Start-Process 'http://localhost:8083'
Write-Host 'ExamGuru is running. Admin: 8081 | Candidate: 8082 | Examiner: 8083' -ForegroundColor Green
Write-Host 'To stop the app, double-click Stop-ExamGuru.bat.'
