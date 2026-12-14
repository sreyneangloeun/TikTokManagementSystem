import { chromium } from '@playwright/test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createHash, randomBytes } from 'node:crypto'

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
const local=path.join(root,'.local'), screenshots=path.join(root,'docs/screenshots')
fs.mkdirSync(screenshots,{recursive:true})
const fixtures=path.join(local,'fixtures');fs.mkdirSync(fixtures,{recursive:true})
const results=[], state={run:Date.now().toString(), consoleErrors:[], networkErrors:[]}
const hash=buffer=>createHash('sha256').update(buffer).digest('hex')
let adminToken,userToken,registered,video,parent,reply,tagId
const username='reellab_user_test', admin='reellab_admin_test'
const userPassword=process.env.REELLAB_TEST_USER_PASSWORD,adminPassword=process.env.REELLAB_TEST_ADMIN_PASSWORD
assert(userPassword&&adminPassword,'Load local test credentials with test-e2e.ps1')
const browser=await chromium.launch({headless:true,channel:'msedge',args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']})
const context=await browser.newContext({viewport:{width:1440,height:1000}})
context.setDefaultTimeout(60000)
const page=await context.newPage()
page.on('pageerror',e=>state.consoleErrors.push(e.message))
page.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=400)state.networkErrors.push(`${r.status()} ${new URL(r.url()).pathname}`)})
const request=async(method,url,body,token,expected=200)=>{
  const headers={};if(token)headers.Authorization=`Bearer ${token}`
  if(body&&!(body instanceof FormData))headers['Content-Type']='application/json'
  const response=await fetch('http://127.0.0.1:8082/api'+url,{method,headers,body:body instanceof FormData?body:body?JSON.stringify(body):undefined,signal:AbortSignal.timeout(30000)})
  const bytes=Buffer.from(await response.arrayBuffer())
  let data;try{data=JSON.parse(bytes.toString())}catch{data=bytes}
  assert.equal(response.status,expected,`${method} ${url}: expected ${expected}, got ${response.status}: ${bytes.toString().slice(0,300)}`)
  return {data,response,bytes}
}
const run=async(id,feature,fn,dependencies=[])=>{
  if(dependencies.some(id=>!results.some(r=>r.id===id&&r.status==='PASS'))){results.push({id,feature,status:'BLOCKED',actual:'Prerequisite failed'});return}
  try{const actual=await fn();results.push({id,feature,status:'PASS',actual:actual||'Verified against running application'})}
  catch(e){results.push({id,feature,status:'FAIL',actual:e.message.slice(0,700)})}
  console.log(`${id} ${results.at(-1).status} ${feature}`)
}
const login=async(name,password)=> (await request('POST','/auth/login',{identity:name,password})).data
const uiLogin=async(name,password)=>{
  await page.goto('http://localhost:5173/login')
  await page.locator('input[name=identity]').fill(name)
  await page.locator('input[name=password]').fill(password)
  await page.getByRole('button',{name:'Sign in',exact:true}).click()
  await page.waitForURL(url=>!url.pathname.includes('/login'))
  await page.waitForLoadState('networkidle')
}
const formVideo=(file,title,caption='')=>{
  const f=new FormData();f.set('title',title);f.set('caption',caption)
  f.set('video',new Blob([fs.readFileSync(file)],{type:'video/webm'}),path.basename(file));return f
}
const schema=fs.readFileSync(path.join(local,'schema-before.jsonl'),'utf8').split(/\r?\n/).filter(s=>s.startsWith('{')).map(s=>JSON.parse(s))
try {
  // Produce real playable binary fixtures in the browser; no downloaded media.
  await page.goto('about:blank')
  await page.bringToFront()
  for(const [name,color] of [['original','#142c42'],['replacement','#4d184a']]) {
    await page.evaluate(({color})=>{
      const canvas=document.createElement('canvas');canvas.width=360;canvas.height=640
      document.body.append(canvas)
      const ctx=canvas.getContext('2d');let frame=0
      const draw=()=>{ctx.fillStyle=color;ctx.fillRect(0,0,360,640);ctx.fillStyle='#25e6d3';ctx.fillRect(20+(frame++%10)*8,220,150,150);ctx.fillStyle='white';ctx.font='bold 30px sans-serif';ctx.fillText('ReelLab QA',70,140)}
      const stream=canvas.captureStream(0), chunks=[]
      const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8'})
      const completed=new Promise(resolve=>recorder.onstop=resolve)
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.start(100)
      window.qaRecording={canvas,draw,stream,recorder,chunks,completed}
    },{color})
    for(let index=0;index<18;index++){
      await page.evaluate(()=>{const r=window.qaRecording;r.draw();r.stream.getVideoTracks()[0].requestFrame()})
      await page.screenshot({animations:'allow'}) // Force a paint in headless Edge.
      await page.waitForTimeout(100)
    }
    const bytes=await page.evaluate(async()=>{
      const r=window.qaRecording;r.recorder.stop();await r.completed;r.stream.getTracks().forEach(t=>t.stop());r.canvas.remove()
      return Array.from(new Uint8Array(await new Blob(r.chunks).arrayBuffer()))
    })
    assert(bytes.length>1024,'Generated WebM must contain real frames, not only a container header')
    fs.writeFileSync(path.join(fixtures,`${name}.webm`),Buffer.from(bytes))
  }
  const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=160;const x=c.getContext('2d');x.fillStyle='#ff335f';x.fillRect(0,0,160,160);x.fillStyle='white';x.font='bold 60px sans-serif';x.fillText('RL',40,105);return c.toDataURL('image/png').split(',')[1]})
  fs.writeFileSync(path.join(fixtures,'cover.png'),Buffer.from(png,'base64'))
  const original=path.join(fixtures,'original.webm'),replacement=path.join(fixtures,'replacement.webm'),cover=path.join(fixtures,'cover.png')

  await run('AUTH-001','Register through React form',async()=>{
    registered={username:`qa_${state.run}`,email:`qa_${state.run}@example.com`,password:randomBytes(24).toString('base64')}
    await page.goto('http://localhost:5173/register');await page.screenshot({path:path.join(screenshots,'register.png'),fullPage:true})
    for(const [name,value] of Object.entries({...registered,confirm:registered.password}))await page.locator(`input[name=${name}]`).fill(value)
    const response=page.waitForResponse(r=>r.url().endsWith('/api/auth/register')&&r.request().method()==='POST')
    await page.getByRole('button',{name:'Create account',exact:true}).click();const r=await response;assert.equal(r.status(),201)
    registered.session=await r.json();await page.waitForURL('http://localhost:5173/');return 'HTTP 201; browser signed in'
  })
  await run('AUTH-002','Valid website logins',async()=>{const u=await login(username,userPassword),a=await login(admin,adminPassword);userToken=u.token;adminToken=a.token;assert.equal(u.user.role,'USER');assert.equal(a.user.role,'ADMIN');state.userId=u.user.id;state.adminId=a.user.id;return 'Both dedicated accounts log in with correct roles'})
  await run('AUTH-003','Invalid login and missing-field validation',async()=>{await request('POST','/auth/login',{identity:username,password:'Incorrect_QA_password'},undefined,401);await request('POST','/auth/register',{confirm:'x'},undefined,400)})
  await run('AUTH-004','JWT generation',async()=>{const [header,payload,signature]=userToken.split('.');assert.equal(JSON.parse(Buffer.from(header,'base64url')).alg,'HS256');const claims=JSON.parse(Buffer.from(payload,'base64url'));assert.equal(claims.iss,'reellab');assert(claims.exp>claims.iat);assert(signature.length>30) },['AUTH-002'])
  await run('AUTH-005','JWT validation and tamper rejection',async()=>{await request('GET','/auth/me',undefined,userToken);const parts=userToken.split('.');parts[1]=Buffer.from(JSON.stringify({sub:'1',role:'ADMIN'})).toString('base64url');await request('GET','/auth/me',undefined,parts.join('.'),401)},['AUTH-002'])
  await run('AUTH-006','Logout revokes token',async()=>{await request('POST','/auth/logout',undefined,registered.session.token);await request('GET','/auth/me',undefined,registered.session.token,401)},['AUTH-001'])
  await run('AUTH-007','Protected API and UI routes',async()=>{await request('GET','/auth/me',undefined,undefined,401);await page.evaluate(()=>sessionStorage.removeItem('reellab-token'));await page.goto('http://localhost:5173/upload');await page.waitForURL('**/login');await page.locator('input[name=identity]').waitFor({state:'visible'})})
  await run('AUTH-008','Admin authorization',async()=>{await request('GET','/admin/stats',undefined,userToken,403);await request('GET','/admin/stats',undefined,adminToken)},['AUTH-002'])
  const health=(await request('GET','/health')).data
  await run('DB-001','Oracle connectivity',async()=>{assert.equal(health.status,'UP');assert.equal(health.connectionTest,1)})
  await run('DB-002','REELLAB schema and XEPDB1',async()=>{assert.equal(health.schema,'REELLAB');assert.equal(health.currentSchema,'REELLAB');assert.equal(health.container,'XEPDB1')})
  await run('DB-003','Nine required tables',async()=>{assert.equal(health.requiredTables,9);assert.equal(health.existingTables,9);assert.deepEqual(health.missingTables,[])})
  await run('DB-004','Column and LOB mappings',async()=>{assert.deepEqual(health.missingColumns,[]);for(const [table,column,type] of [['USERS','ROLE','VARCHAR2'],['USERS','TOKEN_VERSION','NUMBER'],['USERS','BIO','CLOB'],['USERS','PROFILE_IMAGE','BLOB'],['VIDEOS','CAPTION','CLOB'],['VIDEOS','VIDEO_DATA','BLOB'],['VIDEOS','THUMBNAIL_DATA','BLOB'],['COMMENTS','COMMENT_TEXT','CLOB']])assert(schema.some(c=>c.kind==='column'&&c.table===table&&c.column===column&&c.type===type))})
  await run('DB-005','Enabled application foreign keys',async()=>{const keys=schema.filter(r=>r.kind==='constraint'&&r.type==='R');assert(keys.length>=15);assert(keys.every(r=>r.status==='ENABLED'&&r.referenceOwner==='REELLAB'))})
  await run('DB-006','Identity columns',async()=>{for(const table of ['USERS','VIDEOS','COMMENTS','VIDEO_LIKES','FOLLOWS','HASHTAGS','NOTIFICATIONS'])assert(schema.some(r=>r.kind==='column'&&r.table===table&&r.identity==='YES'))})
  await run('DB-007','Triggers and valid database objects',async()=>{for(const table of ['USERS','VIDEOS','COMMENTS'])assert(schema.some(r=>r.kind==='trigger'&&r.table===table&&r.status==='ENABLED'));assert.equal(schema.filter(r=>r.kind==='invalid').length,0)})

  await run('USER-001','View authenticated profile',async()=>{const p=(await request('GET','/auth/me',undefined,userToken)).data;assert.equal(p.username,username)},['AUTH-002'])
  await run('USER-002','Update profile',async()=>{const f=new FormData();f.set('username',username);f.set('email','user.test@example.com');f.set('bio','ReelLab local QA account');await request('PUT','/users/me',f,userToken)},['AUTH-002'])
  await run('USER-003','Profile image BLOB insert and checksum',async()=>{const f=new FormData();f.set('username',username);f.set('email','user.test@example.com');f.set('bio','Oracle BLOB profile image');f.set('avatar',new Blob([fs.readFileSync(cover)],{type:'image/png'}),'avatar.png');await request('PUT','/users/me',f,userToken);const retrieved=await request('GET',`/users/${state.userId}/avatar`);assert.equal(hash(retrieved.bytes),hash(fs.readFileSync(cover)))},['AUTH-002'])
  await run('USER-004','Biography CLOB update',async()=>{const f=new FormData();f.set('username',username);f.set('email','user.test@example.com');f.set('bio','English CLOB biography '.repeat(250));await request('PUT','/users/me',f,userToken);assert.equal((await request('GET','/auth/me',undefined,userToken)).data.bio,f.get('bio'))},['AUTH-002'])
  await run('USER-005','Khmer CLOB beyond VARCHAR2 limit',async()=>{const bio='សួស្តី ពិភពលោក · Oracle CLOB\n'.repeat(250);const f=new FormData();f.set('username',username);f.set('email','user.test@example.com');f.set('bio',bio);await request('PUT','/users/me',f,userToken);assert.equal((await request('GET','/auth/me',undefined,userToken)).data.bio,bio);return `${bio.length} Unicode characters round-tripped`},['AUTH-002'])

  await run('VIDEO-001','React FormData video and cover upload',async()=>{
    await uiLogin(username,userPassword);await page.goto('http://localhost:5173/upload');await page.waitForLoadState('networkidle')
    await page.locator('input[name=title]').fill(`ReelLab QA ${state.run}`)
    state.caption='សួស្តី · English and Khmer Oracle caption\n'.repeat(150)
    await page.locator('textarea[name=caption]').fill(state.caption)
    state.tag=`qa_${state.run}`;await page.locator('input[name=hashtags]').fill(`#${state.tag}`)
    await page.locator('input[type=file]').nth(0).setInputFiles(original);await page.locator('input[type=file]').nth(1).setInputFiles(cover)
    const response=page.waitForResponse(r=>r.url().endsWith('/api/videos')&&r.request().method()==='POST')
    await page.getByRole('button',{name:'Publish reel',exact:true}).click();const r=await response;assert.equal(r.status(),201,await r.text());video=(await r.json()).id;state.videoId=video
    await page.waitForURL('**/my-videos');assert.equal((await request('GET',`/videos/${video}`)).data.caption,state.caption)
    return `Video ${video} saved through UI with thumbnail and ${state.caption.length}-character caption`
  },['AUTH-002'])
  await run('VIDEO-002','Retrieve video BLOB and compare SHA-256',async()=>{const r=await request('GET',`/videos/${video}/content`);assert.equal(hash(r.bytes),hash(fs.readFileSync(original)));state.originalHash=hash(r.bytes);state.originalBytes=r.bytes.length;const list=(await request('GET','/videos')).data;assert(!('videoData' in list.items[0]));return `${r.bytes.length} bytes; SHA-256 matches original`},['VIDEO-001'])
  await run('VIDEO-003','Browser playback and HTTP seeking',async()=>{await page.goto(`http://localhost:5173/watch/${video}`);const player=page.locator('.video-frame video');await player.evaluate(async v=>{v.muted=true;await v.play()});await page.waitForFunction(()=>document.querySelector('.video-frame video')?.currentTime>.15);const r=await fetch(`http://127.0.0.1:8082/api/videos/${video}/content`,{headers:{Range:'bytes=0-63'}});assert.equal(r.status,206);assert.equal((await r.arrayBuffer()).byteLength,64);assert(r.headers.get('content-range').startsWith('bytes 0-63/'));await page.screenshot({path:path.join(screenshots,'video-playback-desktop.png'),fullPage:true})},['VIDEO-001'])
  await run('VIDEO-004','Thumbnail BLOB retrieval',async()=>{assert.equal(hash((await request('GET',`/videos/${video}/thumbnail`)).bytes),hash(fs.readFileSync(cover)))},['VIDEO-001'])
  await run('VIDEO-005','Edit caption through React form',async()=>{await page.goto(`http://localhost:5173/edit-video/${video}`);await page.locator('textarea[name=caption]').fill('Updated caption · កែប្រែចំណងជើង');const response=page.waitForResponse(r=>r.url().endsWith(`/api/videos/${video}`)&&r.request().method()==='PUT');await page.getByRole('button',{name:'Save changes',exact:true}).click();assert.equal((await response).status(),200);await page.waitForURL('**/my-videos');assert.equal((await request('GET',`/videos/${video}`)).data.caption,'Updated caption · កែប្រែចំណងជើង')},['VIDEO-001'])
  await run('VIDEO-006','Replace video BLOB and verify checksum',async()=>{const f=formVideo(replacement,`ReelLab QA ${state.run}`,'Final QA caption · សួស្តី');f.set('hashtags',state.tag);await request('PUT',`/videos/${video}`,f,userToken);const retrieved=await request('GET',`/videos/${video}/content`);assert.equal(hash(retrieved.bytes),hash(fs.readFileSync(replacement)));state.finalHash=hash(retrieved.bytes);state.finalBytes=retrieved.bytes.length;return `${retrieved.bytes.length} replacement bytes match SHA-256`},['VIDEO-001'])
  await run('VIDEO-007','Delete only a newly created test video',async()=>{const created=(await request('POST','/videos',formVideo(original,`ReelLab QA deletion ${state.run}`),userToken,201)).data.id;await request('DELETE',`/videos/${created}`,undefined,userToken,204);await request('GET',`/videos/${created}`,undefined,undefined,404)},['AUTH-002'])
  await run('VIDEO-008','Video search and pagination',async()=>{const found=(await request('GET',`/videos?q=${state.run}&size=1&page=0`)).data;assert(found.items.some(v=>v.id===video));assert.equal(found.size,1);assert.equal(found.page,0);const next=(await request('GET',`/videos?q=${state.run}&size=1&page=1`)).data;assert.equal(next.items.length,0)},['VIDEO-001'])

  await run('SOCIAL-001','Like video idempotently',async()=>{await request('PUT',`/videos/${video}/like`,undefined,adminToken);await request('PUT',`/videos/${video}/like`,undefined,adminToken);assert.equal((await request('GET',`/videos/${video}`,undefined,adminToken)).data.likeCount,1)},['VIDEO-001','AUTH-002'])
  await run('SOCIAL-002','Unlike video',async()=>{await request('DELETE',`/videos/${video}/like`,undefined,adminToken);assert.equal((await request('GET',`/videos/${video}`)).data.likeCount,0)},['SOCIAL-001'])
  await run('SOCIAL-003','Khmer comment CLOB insertion',async()=>{parent=(await request('POST',`/videos/${video}/comments`,{text:'សួស្តី · comment CLOB '.repeat(260)},adminToken,201)).data.id;assert((await request('GET',`/videos/${video}/comments`)).data.some(c=>c.id===parent&&c.text.length>4000))},['VIDEO-001'])
  await run('SOCIAL-004','Reply belongs to same video',async()=>{reply=(await request('POST',`/videos/${video}/comments`,{text:'Reply · ឆ្លើយតប',parentId:parent},userToken,201)).data.id;assert((await request('GET',`/videos/${video}/comments`)).data.some(c=>c.id===reply&&c.parentCommentId===parent))},['SOCIAL-003'])
  await run('SOCIAL-005','Edit comment',async()=>{await request('PUT',`/comments/${parent}`,{text:'Edited QA comment · កែប្រែ'},adminToken);assert((await request('GET',`/videos/${video}/comments`)).data.some(c=>c.id===parent&&c.text==='Edited QA comment · កែប្រែ'))},['SOCIAL-003'])
  await run('SOCIAL-007','Follow user',async()=>{await request('PUT',`/users/${state.adminId}/follow`,undefined,userToken);assert.equal((await request('GET',`/users/${state.adminId}`,undefined,userToken)).data.following,1)},['AUTH-002'])
  await run('SOCIAL-008','Unfollow user',async()=>{await request('DELETE',`/users/${state.adminId}/follow`,undefined,userToken);assert.equal((await request('GET',`/users/${state.adminId}`,undefined,userToken)).data.following,0)},['SOCIAL-007'])
  await run('SOCIAL-009','Bookmark and saved profile tab',async()=>{await request('PUT',`/videos/${video}/bookmark`,undefined,userToken);assert((await request('GET','/videos?saved=true',undefined,userToken)).data.items.some(v=>v.id===video));await page.goto('http://localhost:5173/profile');await page.getByRole('button',{name:'Saved',exact:true}).click();await page.waitForLoadState('networkidle');assert(await page.getByText(`ReelLab QA ${state.run}`,{exact:true}).count())},['VIDEO-001'])
  await run('SOCIAL-010','Remove bookmark',async()=>{await request('DELETE',`/videos/${video}/bookmark`,undefined,userToken);assert(!(await request('GET','/videos?saved=true',undefined,userToken)).data.items.some(v=>v.id===video))},['SOCIAL-009'])
  await run('SOCIAL-011','Search hashtag',async()=>{const tags=(await request('GET',`/hashtags?q=${state.tag}`)).data;const tag=tags.find(t=>t.name===state.tag);assert(tag);tagId=tag.id},['VIDEO-001'])
  await run('SOCIAL-012','Notification creation and mark read',async()=>{let notes=(await request('GET','/notifications',undefined,userToken)).data;assert(notes.some(n=>n.videoId===video));await request('PUT','/notifications/read',undefined,userToken);notes=(await request('GET','/notifications',undefined,userToken)).data;assert(notes.every(n=>n.isRead===1))},['SOCIAL-003'])

  await run('ADMIN-001','Real dashboard statistics',async()=>{const stats=(await request('GET','/admin/stats',undefined,adminToken)).data;assert(stats.users>=6);assert(stats.videos>=3);assert.equal(stats.health.schema,'REELLAB');assert(Array.isArray(stats.uploads));await uiLogin(admin,adminPassword);await page.goto('http://localhost:5173/admin');await page.waitForLoadState('networkidle');await page.screenshot({path:path.join(screenshots,'admin-dashboard.png'),fullPage:true})},['AUTH-002','VIDEO-001'])
  await run('ADMIN-002','User management and safe role changes',async()=>{await uiLogin(admin,adminPassword);const users=(await request('GET','/admin/users?size=100',undefined,adminToken)).data;assert(users.items.some(u=>u.username===username));await request('PUT',`/admin/users/${registered.session.user.id}/role`,{role:'ADMIN'},adminToken);assert.equal((await login(registered.username,registered.password)).user.role,'ADMIN');await request('PUT',`/admin/users/${registered.session.user.id}/role`,{role:'USER'},adminToken);await page.goto('http://localhost:5173/admin/users');await page.waitForLoadState('networkidle');assert(await page.getByRole('heading',{name:'Users.',exact:true}).isVisible());await page.screenshot({path:path.join(screenshots,'admin-users.png'),fullPage:true})},['AUTH-001','AUTH-002'])
  await run('ADMIN-003','Video management UI',async()=>{await page.goto('http://localhost:5173/admin/videos');await page.waitForLoadState('networkidle');assert(await page.getByText(`ReelLab QA ${state.run}`,{exact:true}).count())},['VIDEO-001'])
  await run('ADMIN-004','Comment management',async()=>{const comments=(await request('GET','/admin/comments?size=100',undefined,adminToken)).data;assert(comments.items.some(c=>c.id===parent));await page.goto('http://localhost:5173/admin/comments');await page.waitForLoadState('networkidle');assert(await page.getByRole('heading',{name:'Comments.',exact:true}).isVisible())},['SOCIAL-003'])
  await run('ADMIN-005','Rename only the QA hashtag through UI',async()=>{await page.goto('http://localhost:5173/admin/hashtags');await page.getByRole('textbox',{name:'Search hashtags'}).fill(state.tag);await page.waitForLoadState('networkidle');const row=page.locator('tbody tr').filter({hasText:state.tag});await row.locator('summary').click();await row.getByRole('button',{name:'Edit',exact:true}).click();await page.locator('.swal2-input').fill(`${state.tag}_renamed`);const response=page.waitForResponse(r=>r.url().endsWith(`/api/admin/hashtags/${tagId}`)&&r.request().method()==='PUT');await page.locator('.swal2-confirm').click();assert.equal((await response).status(),200);await page.waitForLoadState('networkidle');await page.getByRole('cell',{name:`${state.tag}_renamed`,exact:true}).waitFor({state:'visible'});assert((await request('GET',`/videos/${video}`)).data.hashtags.includes(`${state.tag}_renamed`))},['SOCIAL-011'])
  await run('SOCIAL-006','Delete QA parent and cascade its reply',async()=>{await request('DELETE',`/comments/${parent}`,undefined,adminToken);const comments=(await request('GET',`/videos/${video}/comments`)).data;assert(!comments.some(c=>c.id===parent||c.id===reply))},['SOCIAL-004'])

  await run('JOURNEY-001','Actual browser social controls and profile form',async()=>{
    await uiLogin(admin,adminPassword);await page.goto(`http://localhost:5173/watch/${video}`);await page.waitForLoadState('networkidle')
    await page.getByRole('button',{name:'Like video',exact:true}).click();await page.getByRole('button',{name:'Unlike video',exact:true}).waitFor();await page.getByRole('button',{name:'Unlike video',exact:true}).click()
    await page.getByRole('button',{name:'Save video',exact:true}).click();await page.getByRole('button',{name:'Unsave video',exact:true}).waitFor();await page.getByRole('button',{name:'Unsave video',exact:true}).click()
    await page.locator('.follow-small').click();await page.locator('.follow-small').filter({hasText:'Following'}).waitFor();await page.locator('.follow-small').click()
    await page.getByRole('button',{name:'Open comments',exact:true}).click();await page.getByRole('textbox',{name:'Your comment'}).fill('Browser comment · សួស្តី')
    const added=page.waitForResponse(r=>r.url().endsWith(`/api/videos/${video}/comments`)&&r.request().method()==='POST');await page.getByRole('button',{name:'Post comment',exact:true}).click();const commentId=(await(await added).json()).id
    await page.getByRole('button',{name:'Reply',exact:true}).click();await page.getByRole('textbox',{name:'Your comment'}).fill('Browser reply · ឆ្លើយតប');const replyAdded=page.waitForResponse(r=>r.url().endsWith(`/api/videos/${video}/comments`)&&r.request().method()==='POST');await page.getByRole('button',{name:'Post comment',exact:true}).click();assert.equal((await replyAdded).status(),201)
    await page.getByRole('button',{name:`Edit comment by ${admin}`,exact:true}).first().click();await page.getByRole('textbox',{name:'Your comment'}).fill('Edited in browser');const edited=page.waitForResponse(r=>r.url().endsWith(`/api/comments/${commentId}`)&&r.request().method()==='PUT');await page.getByRole('button',{name:'Post comment',exact:true}).click();assert.equal((await edited).status(),200)
    await page.getByRole('button',{name:`Delete comment by ${admin}`,exact:true}).first().click();const deleted=page.waitForResponse(r=>r.url().endsWith(`/api/comments/${commentId}`)&&r.request().method()==='DELETE');await page.getByRole('button',{name:'Confirm',exact:true}).click();assert.equal((await deleted).status(),200);await page.getByRole('button',{name:'Close dialog',exact:true}).click()
    await page.goto('http://localhost:5173/edit-profile');await page.locator('textarea[name=bio]').fill('ReelLab QA administrator · សួស្តី');await page.locator('input[type=file]').setInputFiles(cover);const saved=page.waitForResponse(r=>r.url().endsWith('/api/users/me')&&r.request().method()==='PUT');await page.getByRole('button',{name:'Save changes',exact:true}).click();assert.equal((await saved).status(),200);await page.waitForURL('**/profile');await page.screenshot({path:path.join(screenshots,'profile-desktop.png'),fullPage:true})
  },['VIDEO-001','AUTH-002'])
  await run('AUTH-009','Password change invalidates old token',async()=>{const previous=await login(registered.username,registered.password),next=randomBytes(24).toString('base64');await request('PUT','/auth/password',{currentPassword:registered.password,newPassword:next},previous.token);await request('GET','/auth/me',undefined,previous.token,401);await login(registered.username,next)},['AUTH-001','ADMIN-002'])
  await run('UI-001','Desktop layout',async()=>{await page.goto('http://localhost:5173/');await page.waitForLoadState('networkidle');assert(await page.getByRole('heading',{name:'Your daily scroll.'}).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:path.join(screenshots,'home-desktop.png'),fullPage:true})})
  await run('UI-002','Mobile layout and navigation',async()=>{await page.setViewportSize({width:390,height:844});await page.goto('http://localhost:5173/explore');await page.waitForLoadState('networkidle');assert(await page.getByRole('navigation',{name:'Mobile navigation'}).isVisible());assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));await page.screenshot({path:path.join(screenshots,'explore-mobile.png'),fullPage:true});await page.setViewportSize({width:1440,height:1000})})
  await run('UI-003','Navigation, profile and settings',async()=>{for(const route of ['/following','/my-videos','/profile','/edit-profile','/settings']){await page.goto('http://localhost:5173'+route);await page.waitForLoadState('networkidle');assert(await page.locator('h1').count()>0)}await page.screenshot({path:path.join(screenshots,'settings-desktop.png'),fullPage:true})})
  await run('UI-004','Loading and actual empty states',async()=>{await page.route('**/api/videos?**',async route=>{await new Promise(r=>setTimeout(r,400));await route.continue()});await page.goto(`http://localhost:5173/explore?q=no_results_${state.run}`);await page.getByRole('status',{name:'Loading'}).first().waitFor({state:'visible'});await page.waitForLoadState('networkidle');assert(await page.getByText('No matching reels.',{exact:false}).isVisible());await page.unroute('**/api/videos?**')})
  await run('JOURNEY-002','Actual browser logout',async()=>{await page.locator('.sidebar-account').click();await page.getByRole('button',{name:'Confirm',exact:true}).click();await page.goto('http://localhost:5173/upload');await page.waitForURL('**/login');await page.screenshot({path:path.join(screenshots,'login.png'),fullPage:true})})
  await run('UI-005','No uncaught browser exceptions',async()=>assert.deepEqual(state.consoleErrors,[]))
  await run('UI-006','No unexpected browser API failures',async()=>assert.deepEqual(state.networkErrors,[]))
  // Cleanup only the disposable registration account created by this run.
  if(registered?.session&&adminToken){const cleanup=await login(admin,adminPassword);await request('DELETE',`/admin/users/${registered.session.user.id}`,undefined,cleanup.token)}
  state.results=results;fs.writeFileSync(path.join(local,'e2e-state.json'),JSON.stringify(state,null,2))
} finally {
  await browser.close()
  fs.writeFileSync(path.join(local,'e2e-results.json'),JSON.stringify(results,null,2))
  const count=status=>results.filter(r=>r.status===status).length
  const lines=['# Actual end-to-end testing report','',`Run: ${new Date().toISOString()}. Backend: 8082; frontend: 5173; Oracle: REELLAB / XEPDB1.`,'',`Total ${results.length}; passed ${count('PASS')}; failed ${count('FAIL')}; blocked ${count('BLOCKED')}; pass percentage ${(100*count('PASS')/Math.max(1,results.length)).toFixed(1)}%.`,'','| Test ID | Feature | Expected | Actual | Status |','| --- | --- | --- | --- | --- |',...results.map(r=>`| ${r.id} | ${r.feature} | Successful end-to-end behavior | ${String(r.actual).replaceAll('|','/').replaceAll('\n',' ')} | ${r.status} |`),'','Startup/restart, unit tests and database verification are recorded separately in Audit-Results.md. Screenshots in docs/screenshots are from the actual browser run. Dedicated test accounts and a clearly labelled QA video are retained; original records are not deleted.']
  fs.writeFileSync(path.join(root,'docs/Testing-Report.md'),lines.join('\n'))
}
if(results.some(r=>r.status!=='PASS'))process.exitCode=1
