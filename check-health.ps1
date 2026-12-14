. "$PSScriptRoot\scripts\local-common.ps1"
$health = Invoke-RestMethod 'http://127.0.0.1:8082/api/health' -TimeoutSec 8
$health | ConvertTo-Json -Depth 8
if ($health.status -ne 'UP' -or $health.schema -ne 'REELLAB') { throw 'Backend is not healthy under REELLAB.' }
$proxy = Invoke-RestMethod 'http://localhost:5173/api/health' -TimeoutSec 8
if ($proxy.status -ne 'UP' -or $proxy.schema -ne 'REELLAB') { throw 'Frontend proxy health check failed.' }
Write-Host 'Backend and frontend proxy are healthy.'
