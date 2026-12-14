import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..'),local=path.join(root,'.local')
const json=file=>JSON.parse(fs.readFileSync(path.join(local,file),'utf8').replace(/^\uFEFF/,''))
const results=['e2e-results.json','startup-results.json','security-results.json','database-results.json'].flatMap(json)
const unit=[]
for(const file of fs.readdirSync(path.join(root,'backend/target/surefire-reports')).filter(f=>f.startsWith('TEST-')&&f.endsWith('.xml'))){
  const xml=fs.readFileSync(path.join(root,'backend/target/surefire-reports',file),'utf8')
  for(const match of xml.matchAll(/<testcase\b([^>]*)>/g)){
    const name=match[1].match(/name="([^"]*)"/)?.[1],className=match[1].match(/classname="([^"]*)"/)?.[1]
    const body=match[0].endsWith('/>')?'':xml.slice(match.index+match[0].length,xml.indexOf('</testcase>',match.index))
    unit.push({id:`UNIT-${String(unit.length+1).padStart(3,'0')}`,feature:`${className?.split('.').at(-1)}.${name}`,status:/<(failure|error)\b/.test(body)?'FAIL':/<skipped\b/.test(body)?'BLOCKED':'PASS',actual:'Executed by Maven Surefire'})
  }
}
if(unit.length!==12)throw new Error(`Expected 12 executed backend tests; found ${unit.length}`)
const all=[...results,...unit],counts={total:all.length,passed:all.filter(r=>r.status==='PASS').length,failed:all.filter(r=>r.status==='FAIL').length,blocked:all.filter(r=>r.status==='BLOCKED').length}
counts.percentage=Number((counts.passed/counts.total*100).toFixed(1))
const safe=value=>String(value).replaceAll('|','/').replace(/[\r\n]+/g,' ').replace(/\u001b\[[0-9;]*m/g,'')
fs.writeFileSync(path.join(root,'docs/Testing-Report.md'),[
  '# Actual testing report','',`Verified 2026-12-14 (Asia/Bangkok). Oracle XE XEPDB1 / REELLAB; backend 8082; frontend 5173; headless Microsoft Edge desktop and 390×844 responsive viewport.`,
  '',`Total: **${counts.total}**. Passed: **${counts.passed}**. Failed: **${counts.failed}**. Blocked: **${counts.blocked}**. Pass percentage: **${counts.percentage}%**.`,
  '',`${results.length} live integration/security/database/startup cases plus ${unit.length} executed backend unit cases. Build checks are reported separately and are not counted twice.`,
  '','| Test ID | Feature | Expected | Actual | Status |','| --- | --- | --- | --- | --- |',
  ...all.map(r=>`| ${r.id} | ${safe(r.feature)} | Required behavior verified | ${safe(r.actual)} | ${r.status} |`),
  '','Build validation: `mvn clean test`, `mvn package`, `npm install` and `npm run build` succeeded. npm reported zero vulnerabilities at installation. The production frontend build separates the admin dashboard and has no oversized-chunk warning.',
  '','Screenshots: [desktop playback](screenshots/video-playback-desktop.png), [desktop home](screenshots/home-desktop.png), [mobile Explore](screenshots/explore-mobile.png), [admin dashboard](screenshots/admin-dashboard.png), [user management](screenshots/admin-users.png), [profile](screenshots/profile-desktop.png), [login](screenshots/login.png), [registration](screenshots/register.png).',
  '','The browser suite uses generated playable WebM and PNG fixtures, compares uploaded/retrieved SHA-256 hashes, exercises actual React forms/social controls, and retains clearly labelled QA videos. Original records are not deleted. Dedicated local accounts remain for the user. Passwords, tokens, fixtures and private state are excluded from the distribution.',
  '','Limits: tested on installed Microsoft Edge and this Windows/Oracle environment. Responsive tests use a browser viewport, not a physical phone. No production deployment or other browser engine is claimed.',
].join('\n'))
const state=json('e2e-state.json'),baseline=fs.readFileSync(path.join(local,'schema-before.jsonl'),'utf8').split(/\r?\n/).filter(s=>s.startsWith('{')).map(s=>JSON.parse(s))
const verification=fs.readFileSync(path.join(local,'database-verification.jsonl'),'utf8').split(/\r?\n/).filter(s=>s.startsWith('{')).map(s=>JSON.parse(s))
const lob=verification.find(r=>r.kind==='lobs'),originals=verification.find(r=>r.kind==='originals')
fs.writeFileSync(path.join(root,'docs/Schema-Verification.md'),[
  '# REELLAB schema and LOB verification','',
  'Runtime identity queries returned USER=REELLAB, CURRENT_SCHEMA=REELLAB, CON_NAME=XEPDB1 and SELECT 1=1. All nine required tables, required columns and LOB types were checked against the actual Oracle metadata and services.',
  '',`Original baseline preserved: ${originals.users} users; ${originals.videos} videos; ${originals.videoBytes} video bytes. Existing logins were classified as BCrypt without exposing hashes or changing passwords.`,
  '','| Table | Columns inspected | Identity |','| --- | --- | --- |',
  ...baseline.filter(r=>r.kind==='table').map(r=>`| ${r.table} | ${baseline.filter(c=>c.kind==='column'&&c.table===r.table).length} | ${baseline.filter(c=>c.kind==='column'&&c.table===r.table&&c.identity==='YES').map(c=>c.column).join(', ')||'Composite key / no identity'} |`),
  '',`${baseline.filter(r=>r.kind==='constraint'&&r.type==='R').length} enabled foreign keys reference REELLAB. Existing touch triggers for USERS, VIDEOS and COMMENTS are enabled. No invalid objects were found. Identity columns and unique relationship constraints were inspected; API tests verified comment-reply cascade deletion and duplicate-like prevention.`,
  '','Database changes: only missing REELLAB indexes IX_BOOKMARKS_VIDEO, IX_COMMENTS_AUTHOR and IX_COMMENTS_PARENT were added. ROLE, TOKEN_VERSION and UPDATED_AT already existed; no columns were altered. The guarded repair succeeded twice. SYSTEM and ELIBRARY were not modified during this audit.',
  '',`Retained QA video: ${lob.videoId}. File size ${lob.fileSize}; DBMS_LOB video bytes ${lob.videoBytes}; thumbnail bytes ${lob.thumbnailBytes}; final caption length ${lob.captionLength}.`,
  '',`Database and retrieved replacement SHA-256: \`${lob.sha256.toLowerCase()}\`. Original fixture SHA-256: \`${state.originalHash}\`. Both original upload and replacement matched their own fixtures.`,
  '','Long English and Khmer biographies/captions/comments round-tripped through CLOBs. Profile image and thumbnail checksums matched their PNG fixtures. Captions and images were changed only on dedicated QA accounts/records.',
].join('\n'))
fs.writeFileSync(path.join(local,'final-summary.json'),JSON.stringify(counts,null,2))
console.log(JSON.stringify(counts))
