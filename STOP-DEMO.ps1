$Root=Split-Path -Parent $MyInvocation.MyCommand.Path; $State=Join-Path $Root '.demo-state.json'
if (Test-Path $State) { $s=Get-Content $State | ConvertFrom-Json; foreach($id in @($s.tunnelPid,$s.frontendPid,$s.backendPid)){ if($id){ Stop-Process -Id $id -Force -ErrorAction SilentlyContinue } }; Remove-Item $State -Force }
Write-Host 'ReelLab demo processes stopped.'
