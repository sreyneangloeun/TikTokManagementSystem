param([switch]$Background)
. "$PSScriptRoot\scripts\local-common.ps1"
if (!(Get-Command npm.cmd -ErrorAction SilentlyContinue)) { throw 'Node.js and npm are required.' }
$listener = Get-ReelLabListener 5173
if ($listener) {
    if (Test-ReelLabOwnedProcess $listener) { Write-Host 'ReelLab frontend is already running on 5173.'; return }
    throw "Port 5173 is occupied by unrelated PID $listener."
}
if (!(Test-Path "$PSScriptRoot\frontend\node_modules")) {
    Push-Location "$PSScriptRoot\frontend"
    try { & npm.cmd ci; if ($LASTEXITCODE) { throw 'Frontend dependencies failed to install.' } } finally { Pop-Location }
}
if ($Background) {
    $node = (Get-Command node.exe).Source
    $vite = Join-Path $PSScriptRoot 'frontend\node_modules\vite\bin\vite.js'
    $process = Start-Process -FilePath $node -ArgumentList @(('"{0}"' -f $vite)) -WorkingDirectory "$PSScriptRoot\frontend" -WindowStyle Hidden -PassThru -RedirectStandardOutput "$script:ReelLabLocal\frontend.stdout.log" -RedirectStandardError "$script:ReelLabLocal\frontend.stderr.log"
    $process.Id | Set-Content "$script:ReelLabLocal\frontend.pid"
    Write-Host "Frontend started as PID $($process.Id)."
} else {
    Push-Location "$PSScriptRoot\frontend"
    try { & npm.cmd run dev } finally { Pop-Location }
}
