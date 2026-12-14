import assert from 'node:assert/strict'
import { createHmac } from 'node:crypto'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..')
const response=await fetch('http://127.0.0.1:8082/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({identity:'reellab_user_test',password:process.env.REELLAB_TEST_USER_PASSWORD})})
assert.equal(response.status,200)
const login=await response.json(),claims=JSON.parse(Buffer.from(login.token.split('.')[1],'base64url'))
const tests=[['SEC-002','Expired JWT rejected',{exp:Math.floor(Date.now()/1000)-120,iat:Math.floor(Date.now()/1000)-300}],['SEC-003','Wrong issuer rejected',{iss:'wrong-issuer'}],['SEC-004','Role must agree with database',{role:'ADMIN'}],['SEC-005','Stale token version rejected',{version:claims.version+100}]]
const results=[]
for(const [id,feature,change] of tests){const header=Buffer.from(JSON.stringify({alg:'HS256'})).toString('base64url'),payload=Buffer.from(JSON.stringify({...claims,...change})).toString('base64url'),signature=createHmac('sha256',Buffer.from(process.env.JWT_SECRET_BASE64,'base64')).update(`${header}.${payload}`).digest('base64url');const r=await fetch('http://127.0.0.1:8082/api/auth/me',{headers:{Authorization:`Bearer ${header}.${payload}.${signature}`}});assert.equal(r.status,401,feature);results.push({id,feature,status:'PASS',actual:'HTTP 401 using a correctly signed but invalid token'});console.log(id+' PASS '+feature)}
fs.writeFileSync(path.join(root,'.local/security-results.json'),JSON.stringify(results,null,2))
