. "$PSScriptRoot\scripts\local-common.ps1"
Import-ReelLabEnvironment
$results = New-Object System.Collections.Generic.List[object]
$health = Wait-ReelLabHealth
$results.Add([PSCustomObject]@{id='START-001';feature='Backend readiness';status='PASS';actual="UP as $($health.schema) in $($health.container)"})
$proxy = Invoke-RestMethod 'http://localhost:5173/api/health' -TimeoutSec 5
if ($proxy.schema -ne 'REELLAB') { throw 'Frontend proxy uses the wrong schema.' }
$results.Add([PSCustomObject]@{id='START-002';feature='Frontend and proxy';status='PASS';actual='Frontend 5173 proxies to REELLAB backend 8082'})
$login = Invoke-RestMethod 'http://127.0.0.1:8082/api/auth/login' -Method Post -ContentType 'application/json' -Body (@{identity='reellab_user_test';password=$env:REELLAB_TEST_USER_PASSWORD} | ConvertTo-Json)
$keyBefore = $env:JWT_SECRET_BASE64
for ($iteration=1; $iteration -le 2; $iteration++) {
    $listener = Get-ReelLabListener 8082
    if (!(Test-ReelLabOwnedProcess $listener)) { throw 'Refusing to restart an unverified backend.' }
    Stop-Process -Id $listener
    for ($attempt=0; $attempt -lt 20 -and (Get-ReelLabListener 8082); $attempt++) { Start-Sleep -Milliseconds 250 }
    & "$PSScriptRoot\start-all.ps1" -NoBrowser
    Import-ReelLabEnvironment
    if ($env:JWT_SECRET_BASE64 -ne $keyBefore) { throw 'JWT key changed across restart.' }
    $profile = Invoke-RestMethod 'http://127.0.0.1:8082/api/auth/me' -Headers @{Authorization="Bearer $($login.token)"} -TimeoutSec 8
    if ($profile.username -ne 'reellab_user_test') { throw 'The pre-restart JWT no longer validates.' }
    if ((Get-ReelLabListener 8082) -eq $listener) { throw 'Backend process did not restart.' }
    Write-Host "Restart $iteration verified; original JWT remains valid."
}
$results.Add([PSCustomObject]@{id='START-003';feature='Two backend restarts';status='PASS';actual='Same saved key and original JWT work across two new backend processes'})
& "$PSScriptRoot\start-all.ps1"
$results.Add([PSCustomObject]@{id='START-004';feature='One-command startup';status='PASS';actual='start-all.ps1 validates/reuses services, checks proxy, and invokes browser'})
$savedKey = $env:JWT_SECRET_BASE64
try {
    Remove-Item Env:JWT_SECRET_BASE64 -ErrorAction SilentlyContinue
    $jar = Join-Path $PSScriptRoot 'backend\target\reellab-1.0.0.jar'
    $process = Start-Process -FilePath (Get-Command java.exe).Source -ArgumentList @('-jar', ('"{0}"' -f $jar),'--server.port=0','--spring.profiles.active=production') -WindowStyle Hidden -PassThru -RedirectStandardOutput "$script:ReelLabLocal\production-negative.stdout.log" -RedirectStandardError "$script:ReelLabLocal\production-negative.stderr.log"
    if (!$process.WaitForExit(60000)) { $process.Kill(); throw 'Missing-key negative startup did not terminate.' }
    $process.Refresh()
    $text = Get-Content "$script:ReelLabLocal\production-negative.stdout.log" -Raw
    if ($process.ExitCode -eq 0 -or $text -notmatch 'Configure at least 32 bytes of JWT key material') { throw 'Production did not fail for the expected missing-key validation.' }
    $results.Add([PSCustomObject]@{id='SEC-001';feature='Production fails without JWT key';status='PASS';actual='Separate production process exits nonzero with explicit key validation'})
} finally { $env:JWT_SECRET_BASE64 = $savedKey }
$results | ConvertTo-Json -Depth 5 | Set-Content "$script:ReelLabLocal\startup-results.json" -Encoding UTF8
$results | Format-Table -AutoSize
