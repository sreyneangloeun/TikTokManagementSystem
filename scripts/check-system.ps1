$ErrorActionPreference = 'Continue'
Write-Host 'WSL:'; wsl --status
Write-Host 'Java:'; java -version
Write-Host 'Node:'; node --version
Write-Host 'Ports:'; Get-NetTCPConnection -LocalPort 80,8082,1521 -State Listen -ErrorAction SilentlyContinue | Select-Object LocalPort,OwningProcess
