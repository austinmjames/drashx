// Intended for explicitly authorized CI/release validation; no fixes, billing,
// GitHub changes, or deploys. An absent scanner or network failure is a blocker.
import {spawnSync} from "node:child_process";
import {mkdtempSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import path from "node:path";
import {dependencyGate,secretGate} from "../lib/release-security-report.mjs";
const temporary=mkdtempSync(path.join(tmpdir(),"drashx-security-"));
const parse=raw=>{try{return JSON.parse(raw);}catch{return null;}};
const npm=process.platform==="win32"?"npm.cmd":"npm";
const results=[];
try{
 const audit=spawnSync(npm,["audit","--json","--audit-level=critical"],{encoding:"utf8",timeout:120000,maxBuffer:16*1024*1024});
 const report=dependencyGate(parse(audit.stdout));
 results.push({gate:"lockfile dependency audit",...report,passed:report.passed&&audit.status===0});
 const output=path.join(temporary,"secrets.json");
 const history=spawnSync("git",["rev-parse","--is-shallow-repository"],{encoding:"utf8",timeout:10000});
 const scanner=spawnSync("gitleaks",["git","--redact","--no-banner","--report-format","json","--report-path",output,"."],{encoding:"utf8",timeout:120000,maxBuffer:16*1024*1024});
 let findings=null;try{findings=parse(readFileSync(output,"utf8"));}catch{}
 results.push({gate:"secret scan",...secretGate(findings,scanner.status),passed:history.status===0&&history.stdout.trim()==="false"&&secretGate(findings,scanner.status).passed});
 // Existing test:schema deliberately uses a disposable local DB. Run only on
 // dedicated CI/local executor; never configure hosted DB credentials here.
 if(process.env.DRASHX_DISPOSABLE_SCHEMA_DB!=="1"){
   results.push({gate:"disposable schema and RLS regression",passed:false,reason:"dedicated local fixture not authorized"});
 }else{
   // Strip inherited PostgreSQL target selectors so this test cannot use a
   // hosted server or application database from shell environment variables.
   const localEnv=Object.fromEntries(Object.entries(process.env).filter(([key])=>!key.startsWith("PG")&&!key.startsWith("SUPABASE_")&&key!=="DATABASE_URL"));
   const schema=spawnSync(npm,["run","test:schema"],{env:localEnv,stdio:"inherit",timeout:180000});
   results.push({gate:"disposable schema and RLS regression",passed:schema.status===0});
 }
 for(const result of results)console.log(JSON.stringify(result));
 if(results.some(result=>!result.passed))process.exitCode=1;
}finally{rmSync(temporary,{recursive:true,force:true});}
