$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path
$Backend = Join-Path $Root 'backend'
$Frontend = Join-Path $Root 'frontend'
$State = Join-Path $Root '.demo-state.json'
$LogDir = Join-Path $Root '.demo-logs'
$Maven = 'C:\Users\loeun\.maven\maven-3.9.15\bin\mvn.cmd'
$JavaHome = 'C:\Program Files\Java\jdk-26.0.1'
if (Test-Path 'C:\Users\loeun\.jdk\jdk-25.0.2\bin\java.exe') { $JavaHome = 'C:\Users\loeun\.jdk\jdk-25.0.2' }
New-Item -ItemType Directory -Force $LogDir | Out-Null
if (-not $env:DB_PASSWORD) { $secure = Read-Host 'Oracle REELLAB password' -AsSecureString; $ptr=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure); try { $env:DB_PASSWORD=[Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) } }
if (-not $env:JWT_SECRET_BASE64) { $bytes=New-Object byte[] 48; [Security.Cryptography.RandomNumberGenerator]::Fill($bytes); $env:JWT_SECRET_BASE64=[Convert]::ToBase64String($bytes) }
$env:JAVA_HOME=$JavaHome; $env:Path="$JavaHome\bin;$env:Path"; $env:FRONTEND_URL='http://127.0.0.1:4173'
try { $tcp=Test-NetConnection localhost -Port 1521 -WarningAction SilentlyContinue; if (-not $tcp.TcpTestSucceeded) { throw 'Oracle listener localhost:1521 is unavailable.' } } catch { throw }
Push-Location $Backend; & $Maven '-Dmaven.repo.local=C:\Users\loeun\Downloads\ReelLab-Java\m2repo' -q package -DskipTests; Pop-Location
$jar=(Get-ChildItem $Backend\target\*.jar | Where-Object Name -notmatch 'original' | Select-Object -First 1).FullName
$bp=Start-Process -FilePath "$JavaHome\bin\java.exe" -ArgumentList '-jar',"`"$jar`"" -WorkingDirectory $Backend -RedirectStandardOutput (Join-Path $LogDir 'backend.out.log') -RedirectStandardError (Join-Path $LogDir 'backend.err.log') -PassThru
$fp=Start-Process -FilePath 'C:\Program Files\nodejs\npm.cmd' -ArgumentList 'run','preview','--','--host','127.0.0.1','--port','4173' -WorkingDirectory $Frontend -RedirectStandardOutput (Join-Path $LogDir 'frontend.out.log') -RedirectStandardError (Join-Path $LogDir 'frontend.err.log') -PassThru
$deadline=(Get-Date).AddSeconds(60); do { Start-Sleep 2; try { $health=Invoke-RestMethod http://127.0.0.1:8082/api/health -TimeoutSec 3; if ($health.status -eq 'UP') { break } } catch {} } while ((Get-Date) -lt $deadline)
if ($health.status -ne 'UP') { throw 'Backend did not report database health UP. See .demo-logs/backend.err.log.' }
$deadline=(Get-Date).AddSeconds(30); do { Start-Sleep 1; try { $null=Invoke-WebRequest http://127.0.0.1:4173/ -TimeoutSec 3; break } catch {} } while ((Get-Date) -lt $deadline)
$cloudflared=(Get-Command cloudflared -ErrorAction SilentlyContinue).Source
if (-not $cloudflared) { $cloudflared=Join-Path $Root 'cloudflared.exe'; if (-not (Test-Path $cloudflared)) { Invoke-WebRequest https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-windows-amd64.exe -OutFile $cloudflared } }
$cp=Start-Process -FilePath $cloudflared -ArgumentList 'tunnel','--url','http://127.0.0.1:4173','--no-autoupdate' -WorkingDirectory $Root -RedirectStandardOutput (Join-Path $LogDir 'cloudflared.out.log') -RedirectStandardError (Join-Path $LogDir 'cloudflared.err.log') -PassThru
$public=''; $deadline=(Get-Date).AddSeconds(30); do { Start-Sleep 2; $public=(Get-Content (Join-Path $LogDir 'cloudflared.err.log') -ErrorAction SilentlyContinue | Select-String -Pattern 'https://[a-z0-9-]+\.trycloudflare\.com' | Select-Object -Last 1).Matches.Value } while (-not $public -and (Get-Date) -lt $deadline)
@{ backendPid=$bp.Id; frontendPid=$fp.Id; tunnelPid=$cp.Id; publicUrl=$public } | ConvertTo-Json | Set-Content $State
Write-Host "Local:  http://127.0.0.1:4173/"; Write-Host "Public: $public"; Start-Process "http://127.0.0.1:4173/"
