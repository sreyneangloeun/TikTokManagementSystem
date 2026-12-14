$ErrorActionPreference = 'Stop'
Write-Host 'Database connectivity is verified through the protected backend health endpoint.'
curl.exe -i --max-time 10 http://localhost:8082/api/health
