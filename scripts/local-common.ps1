$ErrorActionPreference = 'Stop'
$script:ReelLabRoot = Split-Path $PSScriptRoot -Parent
$script:ReelLabLocal = Join-Path $script:ReelLabRoot '.local'

function Initialize-ReelLabLocal {
    if (!(Test-Path -LiteralPath $script:ReelLabLocal)) { New-Item -ItemType Directory -Path $script:ReelLabLocal | Out-Null }
    $sid = [System.Security.Principal.WindowsIdentity]::GetCurrent().User
    & icacls.exe $script:ReelLabLocal /inheritance:r /grant:r ("*{0}:(OI)(CI)F" -f $sid.Value) | Out-Null
    if ($LASTEXITCODE) { throw 'Could not restrict the local credentials directory to this Windows user.' }
}
function New-ReelLabSecret {
    $bytes = New-Object byte[] 32
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try { $rng.GetBytes($bytes); return [Convert]::ToBase64String($bytes) } finally { $rng.Dispose() }
}
function Import-ReelLabEnvironment {
    $path = Join-Path $script:ReelLabLocal 'credentials.xml'
    if (!(Test-Path -LiteralPath $path)) { throw 'Local credentials are missing. Run .\setup.ps1 once in PowerShell.' }
    $config = Import-Clixml -LiteralPath $path
    $env:DB_USERNAME = 'REELLAB'
    $env:DB_HOST = 'localhost'; $env:DB_PORT = '1521'; $env:DB_SERVICE = 'XEPDB1'
    $env:DB_PASSWORD = [System.Net.NetworkCredential]::new('', $config.DatabasePassword).Password
    $env:JWT_SECRET_BASE64 = [System.Net.NetworkCredential]::new('', $config.JwtSecret).Password
    $env:FRONTEND_URL = 'http://localhost:5173'
    $googleEnv = Join-Path $PSScriptRoot '..\backend\.env'
    if (Test-Path -LiteralPath $googleEnv) {
        $googleLine = Get-Content -LiteralPath $googleEnv | Where-Object { $_ -match '^GOOGLE_CLIENT_ID=(.+)$' } | Select-Object -First 1
    if ($googleLine -and $googleLine -match '^GOOGLE_CLIENT_ID=(.+)$') {
        $env:GOOGLE_CLIENT_ID = $Matches[1].Trim()
    }
    }
    $env:SPRING_PROFILES_ACTIVE = 'local'
    $testPath = Join-Path $script:ReelLabLocal 'test-credentials.xml'
    if (Test-Path -LiteralPath $testPath) {
        $tests = Import-Clixml -LiteralPath $testPath
        $env:REELLAB_TEST_ADMIN_PASSWORD = [System.Net.NetworkCredential]::new('', $tests.AdminPassword).Password
        $env:REELLAB_TEST_USER_PASSWORD = [System.Net.NetworkCredential]::new('', $tests.UserPassword).Password
        $env:APP_LOCAL_PROVISION_TEST_ACCOUNTS = 'true'
    }
    foreach ($name in @('DB_USER','DB_URL','JWT_SECRET','APP_JWT_SECRET','SPRING_DATASOURCE_URL','SPRING_DATASOURCE_USERNAME','SPRING_DATASOURCE_PASSWORD','SPRING_APPLICATION_JSON','APP_JWT_SECRET_BASE64','SERVER_PORT','SERVER_ADDRESS')) {
        Remove-Item -LiteralPath "Env:$name" -ErrorAction SilentlyContinue
    }
}
function Assert-ReelLabTools {
    param([switch]$Frontend)
    if (!(Get-Command java.exe -ErrorAction SilentlyContinue)) { throw 'Install JDK 25 or newer and add java to PATH.' }
    $version = (& java.exe --version | Out-String)
    if ($version -notmatch '(?m)^(?:openjdk|java) (\d+)' -or [int]$Matches[1] -lt 25) { throw 'ReelLab requires Java 25 or newer.' }
    if (!(Get-Command mvn.cmd -ErrorAction SilentlyContinue)) { throw 'Install Maven and add mvn.cmd to PATH.' }
    if ($Frontend) {
        foreach ($tool in @('node.exe','npm.cmd')) { if (!(Get-Command $tool -ErrorAction SilentlyContinue)) { throw "Install Node.js LTS; $tool is missing." } }
    }
}
function Get-ReelLabListener {
    param([int]$Port)
    $line = netstat -ano -p TCP | Where-Object { $_ -match "^\s*TCP\s+\S+:$Port\s+\S+\s+LISTENING\s+(\d+)\s*$" } | Select-Object -First 1
    if ($line -and $line -match 'LISTENING\s+(\d+)') { return [int]$Matches[1] }
    return 0
}
function Test-ReelLabOwnedProcess {
    param([int]$ProcessId)
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$ProcessId"
    return $process -and $process.CommandLine -and $process.CommandLine.Contains($script:ReelLabRoot) -and
        ($process.CommandLine -match 'reellab|ReelLabApplication|vite')
}
function Wait-ReelLabHealth {
    param([int]$Seconds=90)
    $until = (Get-Date).AddSeconds($Seconds)
    do {
        try {
            $health = Invoke-RestMethod 'http://127.0.0.1:8082/api/health' -TimeoutSec 3
            if ($health.status -eq 'UP' -and $health.schema -eq 'REELLAB') { return $health }
        } catch { }
        Start-Sleep -Milliseconds 500
    } while ((Get-Date) -lt $until)
    throw "Backend was not ready as REELLAB. See $script:ReelLabLocal\backend.stderr.log and backend.stdout.log. Credentials are not retried automatically."
}
