// AUS-292: synthetic browser storage and Web Locks, no remote requests.
import http from 'node:http';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright-core';
import chrome from '@sparticuz/chromium';
import ts from 'typescript';
const root=fileURLToPath(new URL('..',import.meta.url));
const source=ts.transpileModule(await fs.readFile(root+'/lib/guest-reader-drafts.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.ES2022,target:ts.ScriptTarget.ES2022}}).outputText;
const server=http.createServer((req,res)=>{if(req.url==='/drafts.js'){res.setHeader('content-type','text/javascript');res.end(source);}else {res.setHeader('content-type','text/html');res.end('<!doctype html><title>Guest storage test</title><script type="module">import * as api from "/drafts.js"; window.drafts=api;</script>');}});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
let browser;try{browser=await chromium.launch({executablePath:await chrome.executablePath(),args:chrome.args,headless:true});const ctx=await browser.newContext();const a=await ctx.newPage(),b=await ctx.newPage();const url='http://127.0.0.1:'+server.address().port;for(const page of [a,b]){await page.goto(url);await page.waitForFunction(()=>window.drafts);assert(await page.evaluate(()=>!!navigator.locks));}
const create=page=>page.evaluate(()=>drafts.withGuestDraftLock(()=>drafts.saveGuestDraft(localStorage,{passage:{book:'genesis',chapter:1,verse:1,end:1},kind:'commentary',title:'Sample',body:'Synthetic private draft'},null)));
const results=await Promise.all([create(a),create(b)]);assert(results.every(r=>r.ok));assert.equal(results.filter(r=>r.value.firstSave).length,1);const read=await a.evaluate(()=>drafts.listGuestDrafts(localStorage));assert(read.ok&&read.value.length===2);
await b.reload();await b.waitForFunction(()=>window.drafts);assert.equal((await b.evaluate(()=>drafts.listGuestDrafts(localStorage))).value.length,2);
const expected=read.value[0];const claim=(page,n)=>page.evaluate(({expected,n})=>drafts.withGuestDraftLock(()=>drafts.claimGuestDraft(localStorage,expected,{accountId:'00000000-0000-4000-8000-00000000000'+n,projectId:n}),true),{expected,n});const claims=await Promise.all([claim(a,1),claim(b,2)]);assert.equal(claims.filter(r=>r.ok).length,1);const won=claims.find(r=>r.ok).value;const receipt={id:won.id,revision:won.revision,kind:won.kind,accountId:won.claim.accountId,projectId:won.claim.projectId,status:'committed'};assert.deepEqual(await a.evaluate(({won,receipt})=>drafts.withGuestDraftLock(()=>drafts.finishGuestImport(localStorage,won,receipt),true),{won,receipt}),{ok:true,value:true});assert.equal((await b.evaluate(()=>drafts.listGuestDrafts(localStorage))).value.length,1);await ctx.close();console.log('Chromium two-tab origin lock, one first-save prompt, reload, competing destination claim, exact receipt cleanup PASS');}finally{await browser?.close();server.close();}
