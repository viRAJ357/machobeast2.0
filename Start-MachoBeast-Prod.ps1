$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot

function New-RandomHex([int] $length) {
    $bytes = New-Object byte[] $length
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes) } finally { $rng.Dispose() }
    return [BitConverter]::ToString($bytes).Replace('-', '').ToLowerInvariant()
}

try {
    if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
        throw 'Docker Desktop is required. Install it from https://www.docker.com/products/docker-desktop/ and open it.'
    }
    docker info *> $null
    if ($LASTEXITCODE -ne 0) {
        throw 'Docker Desktop is not ready. Start Docker Desktop, wait for the engine, and run this file again.'
    }

    if (-not (Test-Path -LiteralPath '.env.prod-run')) {
        $jwt = New-RandomHex 48
        $monitoring = New-RandomHex 32
        $adminPass = (New-RandomHex 16) + 'Aa!9'
        @(
            "PROD_JWT_SECRET=$jwt",
            "PROD_MONITORING_TOKEN=$monitoring",
            "PROD_ADMIN_PASSWORD=$adminPass",
            "ENABLE_LIVE_ORDERS=true",
            "ENABLE_RECONCILE_WORKER=true",
            "TRUST_PROXY_HOPS=1"
        ) | Set-Content -LiteralPath '.env.prod-run' -Encoding ASCII
    }

    $envMap = @{}
    foreach ($line in Get-Content -LiteralPath '.env.prod-run') {
        if ($line -match '^([^#=]+)=(.*)$') { $envMap[$matches[1].Trim()] = $matches[2].Trim() }
    }

    docker compose --env-file .env.prod-run -f compose.prod.yaml up --build -d --wait --wait-timeout 300
    if ($LASTEXITCODE -ne 0) { throw 'Docker Compose production startup failed.' }

    $products = Invoke-RestMethod -Uri 'http://localhost:4173/api/v1/products' -TimeoutSec 10
    if (-not $products.data -or $products.data.Count -eq 0) {
        Write-Host 'Initial product catalog is empty; seeding initial catalog into machobeast_prod...' -ForegroundColor Yellow
        docker compose --env-file .env.prod-run -f compose.prod.yaml run --rm --no-deps -e NODE_ENV=development -e "SEED_ADMIN_PASSWORD=$($envMap['PROD_ADMIN_PASSWORD'])" backend node src/scripts/seedDatabase.js
        if ($LASTEXITCODE -ne 0) { throw 'Initial catalog seeding failed.' }
    }

    $ready = Invoke-RestMethod -Uri 'http://localhost:4173/api/v1/ready' -TimeoutSec 15
    if (-not $ready.ready) { throw 'Database readiness check failed.' }

    $page = Invoke-WebRequest -Uri 'http://localhost:4173' -UseBasicParsing -TimeoutSec 15
    if ($page.StatusCode -ne 200) { throw 'Frontend production check failed.' }

    $metrics = Invoke-RestMethod -Uri 'http://localhost:4173/api/v1/ops/metrics' -Headers @{ Authorization = "Bearer $($envMap['PROD_MONITORING_TOKEN'])" } -TimeoutSec 10
    if ($null -eq $metrics.requests) { throw 'Operational metrics check failed.' }

    Write-Host 'MachoBeast Production Stack is running at http://localhost:4173' -ForegroundColor Green
    Start-Process 'http://localhost:4173'
} catch {
    Write-Host $_.Exception.Message -ForegroundColor Red
    exit 1
}
