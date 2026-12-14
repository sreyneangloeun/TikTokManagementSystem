$Root=Split-Path -Parent $MyInvocation.MyCommand.Path; $State=Join-Path $Root '.demo-state.json'
function Check($name,$url){ try { $r=Invoke-WebRequest $url -TimeoutSec 8; Write-Host "PASS $name ($($r.StatusCode))" } catch { Write-Host "FAIL $name" } }
Check 'Backend health' 'http://127.0.0.1:8082/api/health'; Check 'Frontend' 'http://127.0.0.1:4173/'
if(Test-Path $State){$s=Get-Content $State|ConvertFrom-Json; if($s.publicUrl){Check 'Public HTTPS' $s.publicUrl; Write-Host "URL $($s.publicUrl)"}}
if((Test-NetConnection localhost -Port 1521 -WarningAction SilentlyContinue).TcpTestSucceeded){Write-Host 'PASS Oracle listener'}else{Write-Host 'FAIL Oracle listener'}
