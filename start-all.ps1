param([switch]$NoBrowser)
. "$PSScriptRoot\scripts\local-common.ps1"
Assert-ReelLabTools -Frontend
if (!(Test-Path "$script:ReelLabLocal\credentials.xml")) { & "$PSScriptRoot\setup.ps1" }
& "$PSScriptRoot\start-backend.ps1" -Background
$null = Wait-ReelLabHealth
& "$PSScriptRoot\start-frontend.ps1" -Background
$until = (Get-Date).AddSeconds(30)
$ready = $false
do {
    try {
        $response = Invoke-RestMethod 'http://localhost:5173/api/health' -TimeoutSec 3
        $ready = $response.status -eq 'UP' -and $response.schema -eq 'REELLAB'
    } catch { }
    if (!$ready) { Start-Sleep -Milliseconds 500 }
} while (!$ready -and (Get-Date) -lt $until)
if (!$ready) { throw 'The frontend proxy is not ready. See .local/frontend.stderr.log.' }
Write-Host 'Ready: http://localhost:5173 (API 8082, schema REELLAB)'
if (!$NoBrowser) { Start-Process 'http://localhost:5173' }
