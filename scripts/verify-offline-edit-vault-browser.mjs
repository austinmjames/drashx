import assert from "node:assert/strict";
import {createServer} from "node:http";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {build} from "esbuild";
const bundle=await build({stdin:{contents:`export * from "./lib/offline-edit-outbox";export * from "./lib/offline-edit-vault";export * from "./lib/offline-edit-storage";`,resolveDir:process.cwd()},bundle:true,format:"esm",platform:"browser",write:false});
const server=createServer((req,res)=>{
 if(req.url==="/vault.js"){res.writeHead(200,{"content-type":"application/javascript"});res.end(bundle.outputFiles[0].text);}
 else{res.writeHead(200,{"content-type":"text/html"});res.end("<!doctype html><title>Synthetic vault QA</title>");}
});
await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
let browser;
try{
 browser=await chromium.launch({headless:true,executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args});
 const context=await browser.newContext(),a=await context.newPage(),b=await context.newPage();
 const root="http://127.0.0.1:"+server.address().port;
 await context.route("**/*",route=>new URL(route.request().url()).origin===root?route.continue():route.abort());
 await Promise.all([a.goto(root),b.goto(root)]);
 const scope={accountId:"27200000-0000-4000-8000-000000000001",projectId:123};
 const passphrase="synthetic browser unlock phrase";
 const created=await a.evaluate(async ({scope,passphrase})=>{
  const m=await import("/vault.js"),db=await m.openOfflineVaultStorage(indexedDB);
  const queued=m.queueOfflineEdit(m.emptyOfflineOutbox(scope),scope,{operationId:crypto.randomUUID(),target:{kind:"commentary",verseId:10,entryId:1,editionId:null,draftId:null},baseRevision:"sha256:"+"a".repeat(64),payload:"בְּרֵאשִׁית — λόγος",state:"queued",createdAt:1});
  const original=await m.createOfflineVault(scope,passphrase,queued.outbox);
  const first=await m.writeOfflineVaultStorage(db,original.envelope,null);
  db.close();
  return {first,tag:original.envelope.tag,vaultId:original.envelope.vaultId};
 },{scope,passphrase});
 assert.equal(created.first,"stored");
 // Each independent tab reads and unlocks the same original envelope before
 // racing its own randomized replacement, not merely two calls on one DB connection.
 await Promise.all([a,b].map(page=>page.evaluate(async ({scope,passphrase,created})=>{
  const m=await import("/vault.js"),db=await m.openOfflineVaultStorage(indexedDB);
  const read=await m.readOfflineVaultStorage(db,created.vaultId);
  if(read.status!=="found")throw Error("Missing synthetic fixture");
  const opened=await m.unlockOfflineVault(scope,passphrase,read.envelope);
  if(!opened)throw Error("Cannot unlock synthetic fixture");
  window.syntheticVault={db,m,opened,candidate:await m.resealOfflineVault(opened,scope,opened.outbox)};
 },{scope,passphrase,created})));
 const race=await Promise.all([a,b].map(page=>page.evaluate(async ()=>{
  const {db,m,opened,candidate}=window.syntheticVault;
  const status=await m.writeOfflineVaultStorage(db,candidate,opened.envelope.tag);
  db.close();delete window.syntheticVault;
  return status;
 })));
 assert.deepEqual(race.sort(),["stale","stored"]);
 const result=await b.evaluate(async ({scope,passphrase,created})=>{
  const m=await import("/vault.js"),db=await m.openOfflineVaultStorage(indexedDB);
  const read=await m.readOfflineVaultStorage(db,created.vaultId);
  const older=await m.removeOfflineVaultStorage(db,created.vaultId,created.tag,true);
  const refusal=await m.removeOfflineVaultStorage(db,created.vaultId,read.envelope.tag,false);
  const wrong=await m.unlockOfflineVault({...scope,projectId:124},passphrase,read.envelope);
  const open=await m.unlockOfflineVault(scope,passphrase,read.envelope);
  const removed=await m.removeOfflineVaultStorage(db,created.vaultId,read.envelope.tag,true);
  const after=await m.readOfflineVaultStorage(db,created.vaultId);
  const cipherText=new TextDecoder().decode(read.envelope.ciphertext);
  db.close();
  return {older,refusal,wrong:wrong===null,payload:open?.outbox.operations[0].payload,removed,after:after.status,
   cipherLeaks:cipherText.includes("בְּרֵאשִׁית")||cipherText.includes(scope.accountId),keys:Object.keys(read.envelope).sort()};
 },{scope,passphrase,created});
 assert.equal(result.older,"stale");assert.equal(result.refusal,"invalid");assert(result.wrong);
 assert.equal(result.payload,"בְּרֵאשִׁית — λόγος");assert.equal(result.removed,"removed");assert.equal(result.after,"missing");
 assert(!result.cipherLeaks);assert.deepEqual(result.keys,["ciphertext","iv","salt","tag","vaultId","version"]);
 console.log("Chromium real IndexedDB: cross-tab concurrent CAS, Unicode unlock, stale delete refusal, scope denial, explicit exact cleanup PASS");
 await context.close();
}finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
