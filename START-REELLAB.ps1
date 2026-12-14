$ErrorActionPreference = 'Stop'
& "$PSScriptRoot\start-all.ps1" -NoBrowser
& "$PSScriptRoot\scripts\check-deployment.ps1"
Start-Process 'http://localhost:5173'
