$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
function New-RandomHex([int] $length) {
    $bytes = New-Object byte[] $length
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}
try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) { throw 'Docker Desktop is required. Install it from https://www.docker.com/products/docker-desktop/ and open it.' }
    docker info *> $null
    if ($LASTEXITCODE -ne 0) { throw 'Docker Desktop is not ready. Start Docker Desktop, wait for the engine, and run this file again.' }
    if (-not (Test-Path -LiteralPath '.env.local-run')) {
        $jwt = New-RandomHex 48
        $password = (New-RandomHex 16) + 'Aa!9'
        @("LOCAL_JWT_SECRET=$jwt", "LOCAL_ADMIN_PASSWORD=$password") | Set-Content -LiteralPath '.env.local-run' -Encoding ASCII
    }
    docker compose --env-file .env.local-run -f compose.local.yaml up --build -d --wait --wait-timeout 300
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose startup failed. Check Docker Desktop, port conflicts, and the service logs.' }
    $ready = Invoke-RestMethod -Uri 'http://localhost:5000/api/v1/ready' -TimeoutSec 15
    if (-not $ready.ready) { throw 'Database readiness check failed.' }
    $page = Invoke-WebRequest -Uri 'http://localhost:5173' -UseBasicParsing -TimeoutSec 15
    if ($page.StatusCode -ne 200) { throw 'Frontend readiness check failed.' }
    Write-Host 'MachoBeast is running at http://localhost:5173' -ForegroundColor Green
    Start-Process 'http://localhost:5173'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
