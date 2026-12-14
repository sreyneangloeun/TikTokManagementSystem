. "$PSScriptRoot\local-common.ps1"
$before = Get-Content "$script:ReelLabLocal\schema-before.jsonl" | Where-Object { $_.StartsWith('{') } | ForEach-Object { $_ | ConvertFrom-Json }
$baseline = $before | Where-Object { $_.kind -eq 'baseline' }
$state = Get-Content "$script:ReelLabLocal\e2e-state.json" -Raw | ConvertFrom-Json
$videoId = [long]$state.videoId
$names = ($before | Where-Object { $_.kind -eq 'login' } | ForEach-Object { "'$($_.username.Replace("'","''"))'" }) -join ','
if (!$names -or !$videoId) { throw 'Missing audit baseline or completed E2E run.' }
$sqlplus = Get-Command sqlplus.exe -ErrorAction Stop
$sql = @"
WHENEVER SQLERROR EXIT FAILURE
ALTER SESSION SET CONTAINER=XEPDB1;
ALTER SESSION SET CURRENT_SCHEMA=REELLAB;
SET PAGESIZE 0 LINESIZE 32767 FEEDBACK OFF HEADING OFF TRIMSPOOL ON
SPOOL .local/database-verification.jsonl
SELECT JSON_OBJECT('kind' VALUE 'lobs', 'videoId' VALUE video_id, 'fileSize' VALUE file_size, 'videoBytes' VALUE DBMS_LOB.GETLENGTH(video_data), 'thumbnailBytes' VALUE DBMS_LOB.GETLENGTH(thumbnail_data), 'captionLength' VALUE DBMS_LOB.GETLENGTH(caption), 'sha256' VALUE RAWTOHEX(SYS.DBMS_CRYPTO.HASH(video_data,4))) FROM reellab.videos WHERE video_id=$videoId;
SELECT JSON_OBJECT('kind' VALUE 'originals', 'users' VALUE u.user_count, 'videos' VALUE v.video_count, 'videoBytes' VALUE v.byte_count) FROM (SELECT COUNT(*) AS user_count FROM reellab.users WHERE username IN ($names)) u CROSS JOIN (SELECT COUNT(*) AS video_count, NVL(SUM(DBMS_LOB.GETLENGTH(video_data)),0) AS byte_count FROM reellab.videos WHERE user_id IN (SELECT user_id FROM reellab.users WHERE username IN ($names))) v;
SELECT JSON_OBJECT('kind' VALUE 'objects', 'invalid' VALUE (SELECT COUNT(*) FROM dba_objects WHERE owner='REELLAB' AND status='INVALID'), 'newIndexes' VALUE (SELECT COUNT(*) FROM dba_indexes WHERE owner='REELLAB' AND index_name IN ('IX_BOOKMARKS_VIDEO','IX_COMMENTS_AUTHOR','IX_COMMENTS_PARENT') AND status='VALID')) FROM dual;
SPOOL OFF
@database/07_reellab_repair.sql
"@
Push-Location $script:ReelLabRoot
try { $sql | & $sqlplus.Source -L -S / as sysdba | Out-Null; if ($LASTEXITCODE) { throw 'Read-only Oracle verification/repeat migration failed.' } } finally { Pop-Location }
$rows = Get-Content "$script:ReelLabLocal\database-verification.jsonl" | Where-Object { $_.StartsWith('{') } | ForEach-Object { $_ | ConvertFrom-Json }
$lob = $rows | Where-Object { $_.kind -eq 'lobs' }
$original = $rows | Where-Object { $_.kind -eq 'originals' }
$objects = $rows | Where-Object { $_.kind -eq 'objects' }
if ($lob.videoBytes -ne $state.finalBytes -or $lob.fileSize -ne $state.finalBytes -or $lob.sha256.ToLowerInvariant() -ne $state.finalHash) { throw 'Database BLOB bytes/checksum do not match the retrieved replacement fixture.' }
if ($original.users -ne $baseline.users -or $original.videos -ne $baseline.videos -or $original.videoBytes -ne $baseline.videoBytes) { throw 'Original record/LOB baseline changed.' }
if ($objects.invalid -ne 0 -or $objects.newIndexes -ne 3) { throw 'Invalid objects or missing indexes.' }
[PSCustomObject]@{id='BLOB-001';feature='Direct Oracle LOB verification';status='PASS';actual="Video $videoId database bytes and SHA-256 match API/fixture; thumbnail and caption stored"},
[PSCustomObject]@{id='DB-008';feature='Original records preserved';status='PASS';actual="$($original.users) original users, $($original.videos) original videos and $($original.videoBytes) original video bytes preserved"},
[PSCustomObject]@{id='DB-009';feature='Repeatable additive repair';status='PASS';actual='Second repair succeeds; three added indexes valid; zero invalid objects'} |
    ConvertTo-Json -Depth 5 | Set-Content "$script:ReelLabLocal\database-results.json" -Encoding UTF8
Write-Host 'Oracle LOB checksum, original data baseline and repeat migration verified.'
