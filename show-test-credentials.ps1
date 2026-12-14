# Explicit interactive display only. Do not redirect this output to a report/log.
. "$PSScriptRoot\scripts\local-common.ps1"
$tests = Import-Clixml -LiteralPath "$script:ReelLabLocal\test-credentials.xml"
Write-Host 'Local website: http://localhost:5173/login'
Write-Host ('Administrator: ' + $tests.AdminUsername)
Write-Host ([System.Net.NetworkCredential]::new('', $tests.AdminPassword).Password)
Write-Host ('Regular user: ' + $tests.UserUsername)
Write-Host ([System.Net.NetworkCredential]::new('', $tests.UserPassword).Password)
