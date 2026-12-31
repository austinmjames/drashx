// Public timeline reads must not refresh a signed-in session or leak a cookie to cache.
// Build with NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4582 and _PUBLISHABLE_KEY=fixture.
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {createServer} from "node:http";
import {once} from "node:events";
import {setTimeout as sleep} from "node:timers/promises";
const apiPort=Number(process.env.DRASHX_FIXTURE_API_PORT||4582),port=Number(process.env.DRASHX_TEST_PORT||4616),base="http://127.0.0.1:"+port;
const id="00000000-0000-4000-8000-000000000123",user={id,email:"synthetic@example.test",aud:"authenticated",role:"authenticated",created_at:"2026-01-01",app_metadata:{},user_metadata:{}},enc=v=>Buffer.from(JSON.stringify(v)).toString("base64url"),exp=Math.floor(Date.now()/1000)+3600;
const cookie="sb-127-auth-token=base64-"+enc({access_token:[enc({alg:"HS256"}),enc({sub:id,exp}),"fixture"].join("."),refresh_token:"fixture",expires_at:exp,user});
let hits=0;
const api=createServer((req,res)=>{hits++;res.setHeader("Content-Type","application/json");res.end(JSON.stringify(req.url.startsWith("/auth/v1/user")?user:[]));});
api.listen(apiPort,"127.0.0.1");await once(api,"listening");
const app=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",String(port)],{env:{...process.env,NEXT_TELEMETRY_DISABLED:"1",NEXT_PUBLIC_SUPABASE_URL:"http://127.0.0.1:"+apiPort,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture"},stdio:"inherit"});
try{
 let ready=false;for(let i=0;i<50&&!ready;i++){try{ready=(await fetch(base+"/api/research/timeline?event=event:death-of-sarah")).ok;}catch{}if(!ready)await sleep(100);}assert(ready);
 // Confirm the synthetic signed-in request can actually reach the auth fixture.
 await fetch(base+"/settings",{headers:{cookie},redirect:"manual"});assert(hits>0,"signed-in control must reach fixture");
 hits=0;
 for(const [method,q,cache] of [["GET","event=event:death-of-sarah",/^public/],["HEAD","event=event:death-of-sarah",/^public/],["GET","q=machpelah",/^private, no-store/]]){
  const r=await fetch(base+"/api/research/timeline?"+q,{method,headers:{cookie},redirect:"manual"});
  assert.equal(r.status,200);assert.match(r.headers.get("cache-control")||"",cache);assert.equal(r.headers.get("set-cookie"),null);
  if(method==="GET")await r.json();
 }
 assert.equal(hits,0,"public timeline detail and search must not refresh auth or query user data");
 console.log("Configured signed-in timeline endpoint detail/HEAD/search: no auth calls or cookies; cache policy PASS");
}finally{app.kill();api.close();}
