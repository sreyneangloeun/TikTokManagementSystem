$ErrorActionPreference = 'Continue'
curl.exe -i --max-time 10 http://localhost:8082/api/health
curl.exe -i --max-time 10 http://localhost:5173/
