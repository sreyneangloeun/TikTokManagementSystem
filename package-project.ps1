$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$rootPath = [IO.Path]::GetFullPath($PSScriptRoot).TrimEnd('\') + '\'
$outputDirectory = Join-Path $PSScriptRoot 'artifacts'
New-Item -ItemType Directory -Force -Path $outputDirectory | Out-Null
$archivePath = Join-Path $outputDirectory 'ReelLab-Java-repaired.zip'
$files = New-Object 'System.Collections.Generic.List[System.IO.FileInfo]'
foreach ($file in (Get-ChildItem -LiteralPath $PSScriptRoot -File)) {
    if ($file.Extension -eq '.ps1' -or $file.Name -in @('README.md','.gitignore')) { $files.Add($file) }
}
foreach ($relative in @('scripts','backend\src','frontend\src','frontend\tests','frontend\dist','docs\screenshots')) {
    $directory = Join-Path $PSScriptRoot $relative
    if (Test-Path -LiteralPath $directory) { Get-ChildItem -LiteralPath $directory -Recurse -File | Where-Object { $_.Extension -ne '.map' } | ForEach-Object { $files.Add($_) } }
}
foreach ($relative in @('backend\pom.xml','frontend\package.json','frontend\package-lock.json','frontend\vite.config.js','frontend\index.html','frontend\.env.example','frontend\README.md','backend\.env.example','.vscode\tasks.json','bin\reellab.jar','docs\API.md','docs\Audit-Results.md','docs\Testing-Report.md','docs\Schema-Verification.md','docs\ReelLab.postman_collection.json','database\00_owner.sql','database\01_schema.sql','database\02_sample.sql','database\03_verify.sql','database\05_social_features.sql','database\06_authentication_columns.sql','database\07_reellab_repair.sql','database\ReelLab-Full-Fixed.sql','database\inspect_reellab.sql')) {
    $file = Get-Item -LiteralPath (Join-Path $PSScriptRoot $relative) -ErrorAction SilentlyContinue
    if ($file) { $files.Add($file) }
}
if (!(Test-Path "$PSScriptRoot\bin\reellab.jar")) { throw 'Build and copy the executable JAR into bin before packaging.' }
$stream=[IO.File]::Open($archivePath,[IO.FileMode]::Create)
$zip=New-Object IO.Compression.ZipArchive($stream,[IO.Compression.ZipArchiveMode]::Create)
try {
    foreach ($file in ($files | Sort-Object FullName -Unique)) {
        $absolute=[IO.Path]::GetFullPath($file.FullName)
        if (!$absolute.StartsWith($rootPath,[StringComparison]::OrdinalIgnoreCase)) { throw 'Archive input escaped the workspace.' }
        $entry=$absolute.Substring($rootPath.Length).Replace('\','/')
        if ($entry -match '(^|/)(\.local|node_modules|target|test-results|playwright-report)(/|$)' -or $entry -match '\.log$' -or ($file.Name -eq '.env')) { throw "Excluded path selected: $entry" }
        [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$absolute,('ReelLab-Java/'+$entry),[IO.Compression.CompressionLevel]::Optimal) | Out-Null
    }
} finally { $zip.Dispose(); $stream.Dispose() }
Write-Host "Created $archivePath with $($files.Count) selected files. Secrets and dependency directories excluded."
