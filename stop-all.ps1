. "$PSScriptRoot\scripts\local-common.ps1"
foreach ($port in @(8082,5173)) {
    $listener = Get-ReelLabListener $port
    if (!$listener) { continue }
    if (!(Test-ReelLabOwnedProcess $listener)) { Write-Warning "Leaving unrelated PID $listener on port $port running."; continue }
    Stop-Process -Id $listener -ErrorAction Stop
    Write-Host "Stopped verified ReelLab PID $listener on port $port."
}
