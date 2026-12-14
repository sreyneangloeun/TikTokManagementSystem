import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
const state=JSON.parse(fs.readFileSync(path.join(root,'.local/e2e-state.json'),'utf8'))
const baseline=fs.readFileSync(path.join(root,'.local/schema-before.jsonl'),'utf8').split(/\r?\n/).filter(s=>s.startsWith('{')).map(s=>JSON.parse(s))
const originals=new Set(baseline.filter(r=>r.kind==='login').map(r=>r.username))
const call=async(method,url,body,token,status=200)=>{
  const r=await fetch('http://127.0.0.1:8082/api'+url,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined})
  if(r.status!==status)throw new Error(`Cleanup ${method} ${url} returned ${r.status}`)
  return r.status===204?null:r.text().then(s=>s?JSON.parse(s):null)
}
const login=await call('POST','/auth/login',{identity:'reellab_admin_test',password:process.env.REELLAB_TEST_ADMIN_PASSWORD})
const oldRuns=new Set(),deleted=[]
const videos=(await call('GET',`/videos?creator=${state.userId}&size=100`)).items
for(const video of videos){
  const match=/^ReelLab QA (\d{13})$/.exec(video.title)
  if(!match||video.id===state.videoId||video.userId!==state.userId)continue
  oldRuns.add(match[1]);await call('DELETE',`/videos/${video.id}`,undefined,login.token,204);deleted.push(`Obsolete QA video ${video.id}`)
}
for(const user of (await call('GET','/admin/users?q=qa_&size=100',undefined,login.token)).items){
  const match=/^qa_(\d{13})$/.exec(user.username)
  if(match&&oldRuns.has(match[1])&&user.role==='USER'&&user.email===`${user.username}@example.com`&&!originals.has(user.username)){
    await call('DELETE',`/admin/users/${user.id}`,undefined,login.token);deleted.push(`Disposable QA registration ${user.id}`)
  }
}
for(const tag of await call('GET','/hashtags?q=qa_')){
  const match=/^qa_(\d{13})(?:_renamed)?$/.exec(tag.name)
  if(match&&oldRuns.has(match[1])&&tag.videoCount===0){await call('DELETE',`/admin/hashtags/${tag.id}`,undefined,login.token);deleted.push(`Orphaned QA hashtag ${tag.id}`)}
}
fs.writeFileSync(path.join(root,'.local/qa-cleanup.json'),JSON.stringify({retainedVideo:state.videoId,deleted},null,2))
console.log(`Retained final QA video ${state.videoId}; removed ${deleted.length} obsolete records created by earlier test runs. Original accounts and videos were excluded.`)
