param([switch]$UpdateDatabaseCredential)
. "$PSScriptRoot\scripts\local-common.ps1"
Initialize-ReelLabLocal
$path = Join-Path $script:ReelLabLocal 'credentials.xml'
if (Test-Path -LiteralPath $path) { $config = Import-Clixml -LiteralPath $path }
else { $config = [PSCustomObject]@{ Version=1; DatabasePassword=$null; JwtSecret=$null } }
if (!$config.JwtSecret) { $config.JwtSecret = ConvertTo-SecureString (New-ReelLabSecret) -AsPlainText -Force }
if (!$config.DatabasePassword -or $UpdateDatabaseCredential) {
    $config.DatabasePassword = Read-Host 'Existing Oracle REELLAB password (not SYSTEM)' -AsSecureString
    if ($config.DatabasePassword.Length -eq 0) { throw 'A database password is required.' }
}
$config | Export-Clixml -LiteralPath $path
$testPath = Join-Path $script:ReelLabLocal 'test-credentials.xml'
if (!(Test-Path -LiteralPath $testPath)) {
    [PSCustomObject]@{
        AdminUsername='reellab_admin_test'; UserUsername='reellab_user_test'
        AdminPassword=(ConvertTo-SecureString (New-ReelLabSecret) -AsPlainText -Force)
        UserPassword=(ConvertTo-SecureString (New-ReelLabSecret) -AsPlainText -Force)
    } | Export-Clixml -LiteralPath $testPath
}
Write-Host 'Saved Windows DPAPI encrypted credentials for this user, excluded from Git. The JWT key is reused.'
Write-Host 'Run .\start-all.ps1.'
