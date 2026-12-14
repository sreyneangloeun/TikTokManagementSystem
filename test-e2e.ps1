. "$PSScriptRoot\scripts\local-common.ps1"
Import-ReelLabEnvironment
try {
    & node.exe "$PSScriptRoot\frontend\tests\e2e.mjs"
    if ($LASTEXITCODE) { throw 'Some end-to-end checks failed. See docs/Testing-Report.md.' }
} finally {
    Remove-Item Env:REELLAB_TEST_ADMIN_PASSWORD,Env:REELLAB_TEST_USER_PASSWORD -ErrorAction SilentlyContinue
}
