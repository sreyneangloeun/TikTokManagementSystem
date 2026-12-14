param([switch]$Background)
. "$PSScriptRoot\scripts\local-common.ps1"
Assert-ReelLabTools
Import-ReelLabEnvironment
$listener = Get-ReelLabListener 8082
if ($listener) {
    if (!(Test-ReelLabOwnedProcess $listener)) { throw "Port 8082 is occupied by unrelated PID $listener." }
    try { $health = Invoke-RestMethod 'http://127.0.0.1:8082/api/health' -TimeoutSec 5 }
    catch { throw 'An existing ReelLab backend is not healthy. Inspect its logs before restarting; credentials are not retried automatically.' }
    $running = Get-Process -Id $listener
    $latestMain = Get-ChildItem "$PSScriptRoot\backend\src\main" -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
    $latestBuild = Get-Item "$PSScriptRoot\backend\pom.xml"
    if ($health.schema -eq 'REELLAB' -and $health.status -eq 'UP' -and $latestMain.LastWriteTime -le $running.StartTime -and $latestBuild.LastWriteTime -le $running.StartTime) {
        Write-Host 'REELLAB backend is already ready on 8082.'; return
    }
    if ($health.status -ne 'UP') { throw 'An unhealthy backend is already running; check its logs before retrying.' }
    Stop-Process -Id $listener
    for ($attempt=0; $attempt -lt 20 -and (Get-ReelLabListener 8082); $attempt++) { Start-Sleep -Milliseconds 250 }
    Write-Host 'Stopped a verified outdated ReelLab backend; loading current REELLAB configuration.'
}
$client = New-Object System.Net.Sockets.TcpClient
try { $client.Connect('localhost',1521) } catch { throw 'Oracle listener is not reachable on localhost:1521.' } finally { $client.Dispose() }
$jar = Join-Path $PSScriptRoot 'backend\target\reellab-1.0.0.jar'
$distributedJar = Join-Path $PSScriptRoot 'bin\reellab.jar'
if (!(Test-Path -LiteralPath $jar) -and (Test-Path -LiteralPath $distributedJar)) { $jar = $distributedJar }
$sourceNewest = Get-ChildItem "$PSScriptRoot\backend\src" -Recurse -File | Sort-Object LastWriteTime -Descending | Select-Object -First 1
if (!(Test-Path -LiteralPath $jar) -or $sourceNewest.LastWriteTime -gt (Get-Item -LiteralPath $jar).LastWriteTime -or (Get-Item "$PSScriptRoot\backend\pom.xml").LastWriteTime -gt (Get-Item -LiteralPath $jar).LastWriteTime) {
    Push-Location "$PSScriptRoot\backend"
    try { & mvn.cmd -q -DskipTests package; if ($LASTEXITCODE) { throw 'Backend build failed.' }; $jar = Join-Path $PSScriptRoot 'backend\target\reellab-1.0.0.jar' } finally { Pop-Location }
}
if ($Background) {
    $java = (Get-Command java.exe).Source
    $process = Start-Process -FilePath $java -ArgumentList @('-jar', ('"{0}"' -f $jar)) -WorkingDirectory "$PSScriptRoot\backend" -WindowStyle Hidden -PassThru -RedirectStandardOutput "$script:ReelLabLocal\backend.stdout.log" -RedirectStandardError "$script:ReelLabLocal\backend.stderr.log"
    $process.Id | Set-Content "$script:ReelLabLocal\backend.pid"
    Write-Host "Backend started as PID $($process.Id)."
} else {
    Push-Location "$PSScriptRoot\backend"
    try { & java.exe -jar $jar; if ($LASTEXITCODE) { throw 'Backend stopped with an error.' } } finally { Pop-Location }
}
