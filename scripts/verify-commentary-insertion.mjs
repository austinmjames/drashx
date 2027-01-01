import {verifySettledPhoneCommentary} from "./staging-qa-layout.mjs";
import {selectMenuValue} from "./select-menu-test-helper.mjs";
// Actual reader/editor fixture with disposable positional saves and a stale-position response.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const advancedOnly=process.argv.includes("--advanced-layout");
const hoverOnly=process.argv.includes("--hover-controls");
const neutralStates=process.argv.includes("--neutral-control-states");
const replyOnly=process.argv.includes("--reply-layout")||neutralStates;
const focusOnly = process.argv.includes("--focus-writing");
const latePrepend = process.argv.includes("--late-prepend");
const boundaryOnly = latePrepend || process.argv.includes("--boundary");
let releasePrevious;
let previousRequested = false;
const previousGate = latePrepend ? new Promise(resolve => { releasePrevious = resolve; }) : null;
const editor = "00000000-0000-4000-8000-000000000811";
const viewer = "00000000-0000-4000-8000-000000000822";
const project = { id: 9, slug: "reader-fixture", title: "Reader fixture", owner_id: editor, created_at: "2026-01-01" };
const paneSwitcher=process.argv.includes("--pane-project-switcher");
const second={...project,id:10,slug:"second-reader-fixture",title:"Second reader fixture"};
const user = id => ({ id, email: "reader@example.test", aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "2026-01-01" });
const enc = data => Buffer.from(JSON.stringify(data)).toString("base64url");
function session(id) {
  const expires = Math.floor(Date.now() / 1000) + 3600;
  const access = [enc({ alg: "HS256", typ: "JWT" }), enc({ exp: expires, sub: id }), "fixture"].join(".");
  return "base64-" + enc({ access_token: access, refresh_token: "fixture", expires_at: expires, user: user(id) });
}
const notes = [
  { id:101, verse_id:1, title:"One", body:"First existing note. ".repeat(100) },
  { id:102, verse_id:1, title:"Two", body:"Second existing note. ".repeat(100) },
].map(note => ({ ...note, author_id: editor, kind: "lemma", body_doc: null, commentary_footnotes: [], project_commentary_discussions: [] }));
const inserts = [];
let delayedReplyDelete=null, replyDeleteWrites=0;
let replySequence=500;
const replyRows=()=>notes.flatMap(note=>note.project_commentary_discussions);
if(replyOnly) notes[0].project_commentary_discussions=[
  {id:301,author_id:editor,body:"My sample reply",created_at:"2026-12-20T00:00:00Z",resolved_at:null},
  {id:302,author_id:viewer,body:"Other resolved reply",created_at:"2026-12-20T00:00:00Z",resolved_at:"2026-12-20T01:00:00Z"},
];
const sampleArticles = [
  { id: 81, project_id: 9, scope: "chapter", chapter_id: 1, book_id: null, section_id: null, title: "Creation overview", body: "This is the fixture article.", body_doc: null, position: 0 },
  { id: 82, project_id: 88, scope: "chapter", chapter_id: 1, book_id: null, section_id: null, title: "Creation outside the project", body: "Fixture project only.", body_doc: null, position: 0 },
];
let rejectNext = false;
let insertDisposition = null;
let paneSaveGate=null;
let delayedSave = null;
const fixture = createServer(async (req, res) => {
  const path = new URL(req.url, "http://localhost");
  let id;
  try { id = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).sub; } catch {}
  const role = id === editor ? "owner" : id === viewer ? "viewer" : null;
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  switch (path.pathname.split("/").at(-1)) {
    case "user": return role ? send(user(id)) : send({ message: "Sign in required" }, 401);
    case "read_public_profile": return send(null);
    case "project_reply_members": return send(role ? [{user_id:editor},{user_id:viewer}] : []);
    case "profiles": return send(role ? [{ id, full_name: role, details_prompted_at: "2026-01-01" }] : []);
    case "legal_documents": return send([{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}]);
    case "legal_acceptances": return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    case "projects": return send(role?[project,...(paneSwitcher&&role==="owner"?[second]:[])].filter(x=>!path.searchParams.has("slug")||path.searchParams.get("slug")==="eq."+x.slug):[]);
    case "project_members": await sleep(450); return send(role?[project,...(paneSwitcher&&role==="owner"?[second]:[])].filter(x=>!path.searchParams.has("project_id")||path.searchParams.get("project_id")==="eq."+x.id).map(x=>({project_id:x.id,user_id:id,role,projects:x})):[]);
    case "books": return send([{ id: 1, slug: "genesis", work_id: 1, osis_code: "Gen", title: "Genesis" }]);
    case "chapters":
      if (previousGate && path.searchParams.get("number") === "eq.1") { previousRequested = true; await previousGate; }
      return send((boundaryOnly ? [1, 2, 3] : [1, 2])
      .map(number => ({ id: number, number, book_id: 1 }))
      .filter(row => ["id","number","book_id"].every(key => !path.searchParams.has(key) || path.searchParams.get(key) === "eq." + row[key])));
    case "chapter_intro_articles": {
      const projectId = path.searchParams.get("project_id");
      if (!projectId || projectId !== "eq.9") return send([]);
      const title = path.searchParams.get("title")?.replace(/^ilike\.%|%$/g, "").toLowerCase();
      const idQuery = path.searchParams.get("id");
      return send(sampleArticles.filter(article => article.project_id === 9 && (!title || article.title.toLowerCase().includes(title))
        && (!idQuery || idQuery === "eq." + article.id || idQuery === "in.(" + article.id + ")")));
    }
    case "verses": {
      if (boundaryOnly) {
        const rows = [1, 2, 3].flatMap(chapter => Array.from({length:10}, (_,i) => ({
          id: (chapter-1)*100+i+1, chapter_id:chapter, number:i+1, osis_id:`Gen.${chapter}.${i+1}`,
          original_text:"בראשית", verse_translations:[{translation_id:1, body:("Reading chapter "+chapter+". ").repeat(16)}],
        })));
        return send(rows.filter(row => ["id","chapter_id","osis_id","number"].every(key => !path.searchParams.has(key) || path.searchParams.get(key)==="eq."+row[key])));
      }
      const chapter = path.searchParams.get("chapter_id") === "eq.2" ? 2 : 1;
      return send(Array.from({ length: chapter === 1 ? 31 : 25 }, (_, i) => ({
        id: (chapter - 1) * 100 + i + 1, number: i + 1, osis_id: "Gen." + chapter + "." + (i + 1),
        original_text: "בראשית", verse_translations: [{ translation_id: 1, body: "Verse " + (i + 1) }],
      })).filter(row => ["id","number"].every(key => !path.searchParams.has(key) || path.searchParams.get(key) === "eq." + row[key])));
    }
    case "work_base_translations": return send([{ translation_id: 1 }]);
    case "project_verse_translations": return send(role ? [{ verse_id: 1, body: "Edited verse", is_edited: true }, { verse_id: 2, body: "Reset verse", is_edited: false }] : []);
    case "commentaries": {
      if (!role||path.searchParams.get("project_id")==="eq.10") return send([]);
      const match = path.searchParams.get("id");
      if (req.method === "DELETE") {
        if (role !== "owner") return send({code:"42501",message:"Denied"},403);
        const index = notes.findIndex(note => match === "eq." + note.id &&
          path.searchParams.get("verse_id") === "eq." + note.verse_id);
        return send(index === -1 ? [] : [{id:notes.splice(index,1)[0].id}]);
      }
      return send(match ? notes.filter(note => match === "eq." + note.id) : notes);
    }
    case "project_commentary_discussions": {
      if (!role) return send([]);
      const eqId=path.searchParams.get("id");
      const target=replyRows().find(row=>eqId==="eq."+row.id);
      if(req.method==="GET") return send(target?[target]:[]);
      if(role!=="owner")return send({code:"42501",message:"Denied"},403);
      if(req.method==="DELETE"){
        if(delayedReplyDelete){replyDeleteWrites++;const gate=delayedReplyDelete;gate.received();await gate.wait;if(gate.reject)return send({code:"42501",message:"Synthetic rejected delete"},403);}
        const note=notes.find(n=>n.project_commentary_discussions.includes(target));
        if(!note)return send([]);
        note.project_commentary_discussions=note.project_commentary_discussions.filter(r=>r!==target);
        return send([{id:target.id}]);
      }
      const chunks=[];for await(const c of req)chunks.push(c);
      const data=JSON.parse(Buffer.concat(chunks));
      if(req.method==="POST"){
        const note=notes.find(n=>n.id===data.commentary_id);
        if(!note)return send({code:"42501"},403);
        note.project_commentary_discussions.push({id:++replySequence,body:data.body,author_id:editor,created_at:"2026-12-20T00:00:00Z",resolved_at:null});
        return send([]);
      }
      if(req.method==="PATCH"&&target){Object.assign(target,data);return send([{id:target.id}]);}
      return send([]);
    }
    case "studio_save_commentary": {
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const data = JSON.parse(Buffer.concat(chunks));
      const note = notes.find(row => row.id === data.p_entry && row.verse_id === data.p_verse);
      if (delayedSave) {
        const gate = delayedSave;
        gate.received(data);
        await gate.wait;
        if (gate.reject) return send({code:"42501",message:"Synthetic rejected save"},403);
      }
      if (role !== "owner" || data.p_project !== project.id || !note) return send({code:"42501",message:"Denied"},403);
      Object.assign(note,{body:data.p_body,title:data.p_title,kind:data.p_style,body_doc:data.p_document,
        commentary_footnotes:data.p_notes ?? []});
      return send(note.id);
    }
    case "studio_insert_commentary": {
      if(paneSaveGate)await paneSaveGate;
      const chunks = [];
      for await (const part of req) chunks.push(part);
      const data = JSON.parse(Buffer.concat(chunks));
      if (role !== "owner" || data.p_project !== project.id) return send({ code: "42501", message: "Denied" }, 403);
      const here = notes.filter(note => note.verse_id === data.p_verse);
      const at = data.p_previous === null ? 0 : here.findIndex(note => note.id === data.p_previous) + 1;
      inserts.push(data);
      const disposition=insertDisposition;insertDisposition=null;
      if(disposition==="drop-before"){res.destroy();return;}
      if(disposition==="deny")return send({code:"42501",message:"Synthetic rejected insert"},403);
      if (rejectNext) { rejectNext = false; return send({ code: "40001", message: "Position changed" }, 409); }
      if ((data.p_previous !== null && at === 0) || (here[at]?.id ?? null) !== data.p_next) return send({ code: "40001", message: "Position changed" }, 409);
      const id = 106 + inserts.length;
      const end = notes.findIndex(note => note.verse_id === data.p_verse) + here.length;
      const index = here[at] ? notes.indexOf(here[at]) : here.length ? end : notes.length;
      notes.splice(index, 0, { id, verse_id: data.p_verse, body:data.p_body, title:data.p_title, kind:data.p_style, author_id:editor,
        body_doc:data.p_document, commentary_footnotes: data.p_notes ?? [], project_commentary_discussions:[] });
      if(disposition==="commit-drop"){res.destroy();return;}
      return send(id);
    }
    default: return send([]);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4356", base = "http://127.0.0.1:" + port;
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_START ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:" + fixture.address().port, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
async function testKeyboardSkip(page) {
  const skip = page.getByRole("link", { name: "Skip to main content", exact: true });
  await page.keyboard.press("Tab");
  assert.equal(await skip.evaluate(el => el === document.activeElement), true);
  const box = await skip.boundingBox();
  assert.ok(box && box.y >= 0 && box.height >= 44, "Skip link appears within the viewport on keyboard focus");
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.activeElement?.matches("main, [role='main']"));
  assert.equal(await page.getByRole("main").count(), 1);
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => !!document.activeElement?.closest("main, [role='main']")), true, await page.evaluate(() => location.pathname + ": " + document.activeElement?.tagName + " " + document.activeElement?.getAttribute("href") + " " + document.activeElement?.getAttribute("aria-label")));
}

const editorCleanupOnly = process.argv.includes("--editor-simplified");
if (editorCleanupOnly) {
  notes[0].body = "Observation\nCompare the original wording.";
  notes[0].body_doc = {type:"doc",content:[
    {type:"paragraph",content:[{type:"text",text:"Observation",marks:[{type:"bold"}]}]},
    {type:"paragraph",content:[{type:"text",text:"Compare the original wording."}]},
  ]};
}
const passageLabelsOnly = process.env.DRASHX_PASSAGE_LABELS_ONLY === "1";
let browser;
try {
  let ready = false;
  for (let i = 0; i < 100 && !ready; i++) {
    try { ready = (await fetch(base, { signal: AbortSignal.timeout(15_000) })).ok; } catch { await sleep(200); }
  }
  assert.ok(ready);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()), args: bundled.args });
  if(process.argv.includes("--unconfirmed-save")){
    for(const width of [320,390,768,1280]){
      notes.splice(2);inserts.length=0;
      const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light",serviceWorkers:"block"});
      await context.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(25000);const errors=[];page.on("pageerror",error=>errors.push(error.message));
      const route=base+"/projects/reader-fixture/commentary/genesis/1";
      const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});
      const region=panel.getByRole("region",{name:"Add commentary editor",exact:true});
      const body=region.getByRole("textbox",{name:"Commentary",exact:true}),title=region.getByLabel("Title",{exact:true}),save=region.getByRole("button",{name:"Save commentary",exact:true});
      const key="drashx:commentary-draft:v1:"+editor+":9:3:new";
      const stored=()=>page.evaluate(key=>JSON.parse(sessionStorage.getItem(key)??"null")?.draft??null,key);
      const open=async()=>{await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();await page.getByRole("button",{name:"Open commentary for Genesis 1:3",exact:true}).click();await panel.getByRole("button",{name:"Add commentary",exact:true}).click();await region.waitFor();await save.waitFor();};
      await page.goto(route);await open();
      await body.waitFor();assert.match(await body.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/May appear in selected book exports/);
      await title.fill("Review title");await body.fill("Prior draft אור");
      await page.waitForFunction(key=>sessionStorage.getItem(key)?.includes("Prior draft"),key);
      await page.evaluate(()=>{const original=Storage.prototype.setItem;window.__rejectCommentaryStorage=true;Storage.prototype.setItem=function(k,v){if(window.__rejectCommentaryStorage&&String(k).startsWith("drashx:commentary-draft"))throw new DOMException("Synthetic quota","QuotaExceededError");return original.call(this,k,v);};});
      await body.fill("Latest in memory λόγος");
      await region.getByRole("status").filter({hasText:"The latest commentary draft could not be stored in this tab."}).waitFor();
      assert.equal(await body.innerText(),"Latest in memory λόγος");
      assert.match(JSON.stringify(await stored()),/Prior draft/);
      await page.evaluate(()=>window.__rejectCommentaryStorage=false);
      const text="Committed but response lost אור · λόγος";
      await body.fill(text);await page.waitForFunction(([key,text])=>sessionStorage.getItem(key)?.includes(text),[key,text]);
      await region.getByRole("status").filter({hasText:"The latest commentary draft could not be stored"}).waitFor({state:"hidden"});
      insertDisposition="commit-drop";let releasePending;
      paneSaveGate=new Promise(resolve=>{releasePending=resolve;});
      try{
        await save.click();
        await region.locator("form[aria-busy=true]").waitFor();
        assert.equal((await stored()).saveUnconfirmed,true);
        assert.match(JSON.stringify(await stored()),/Committed but response lost/);
      }finally{releasePending();paneSaveGate=null;}
      const warning=region.getByRole("status").filter({hasText:"The previous save was not confirmed."});
      await warning.waitFor();assert.equal(inserts.length,1);assert.equal(notes.filter(n=>n.body===text).length,1);
      assert.equal(await body.innerText(),text);assert.equal((await stored()).saveUnconfirmed,true);
      await save.click();const confirm=page.getByRole("dialog",{name:"Save another commentary?",exact:true});await confirm.waitFor();
      const cancel=confirm.getByRole("button",{name:"Cancel",exact:true});assert.equal(await cancel.evaluate(el=>el===document.activeElement),true);
      await cancel.click();await confirm.waitFor({state:"hidden"});assert.equal(inserts.length,1);assert.equal(await body.innerText(),text);
      await page.reload();await open();
      await region.getByRole("button",{name:"Recover draft",exact:true}).click();
      await warning.waitFor();assert.equal(await title.inputValue(),"Review title");assert.equal(await body.innerText(),text);
      assert.equal((await stored()).saveUnconfirmed,true);await save.click();await confirm.waitFor();await page.keyboard.press("Escape");await confirm.waitFor({state:"hidden"});
      assert.equal(inserts.length,1);
      await region.getByRole("button",{name:"Cancel",exact:true}).click();
      await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
      await region.waitFor({state:"hidden"});assert.equal(await stored(),null);assert.equal(notes.filter(n=>n.body===text).length,1);
      if(width===1280){
        await panel.getByRole("button",{name:"Add commentary",exact:true}).click();await region.waitFor();
        const second="Unconfirmed before write";await body.fill(second);
        insertDisposition="drop-before";await save.click();await warning.waitFor();
        assert.equal(inserts.length,2);assert.equal(notes.filter(n=>n.body===second).length,0);
        insertDisposition="deny";await save.click();await confirm.waitFor();await confirm.getByRole("button",{name:"Save another note",exact:true}).click();
        await region.getByRole("alert").filter({hasText:"The change could not be saved"}).waitFor();assert.equal(inserts.length,3);assert.equal((await stored()).saveUnconfirmed,true);
        await save.click();await confirm.waitFor();await confirm.getByRole("button",{name:"Save another note",exact:true}).click();
        await region.waitFor({state:"hidden"});assert.equal(inserts.length,4);assert.equal(notes.filter(n=>n.body===second).length,1);assert.equal(await stored(),null);
        await panel.getByText(second,{exact:true}).waitFor();
        // The browser itself can lose the server-action response after the
        // RPC has succeeded. Abort the single real response, not the mutation.
        await panel.getByRole("button",{name:"Add commentary",exact:true}).click();await region.waitFor();
        const third="Browser response lost after commit";await body.fill(third);
        const actionPattern="**/projects/reader-fixture/commentary/genesis/1*";
        let actionDropped=false;
        const intercept=async r=>{
          if(!actionDropped&&r.request().method()==="POST"&&r.request().headers()["next-action"]){
            const response=await r.fetch({maxRetries:0});assert(response.ok());actionDropped=true;await r.abort("failed");
          }else await r.continue();
        };
        await page.route(actionPattern,intercept);
        await save.click();await warning.waitFor();
        assert(actionDropped);assert.equal(inserts.length,5);assert.equal(inserts.at(-1).p_body,third);assert.equal(notes.filter(n=>n.body===third).length,1);assert.equal((await stored()).saveUnconfirmed,true);
        await page.unroute(actionPattern,intercept);
        await save.click();await confirm.waitFor();await confirm.getByRole("button",{name:"Cancel",exact:true}).click();assert.equal(inserts.length,5);
        await region.getByRole("button",{name:"Cancel",exact:true}).click();
        await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
        await region.waitFor({state:"hidden"});assert.equal(await stored(),null);assert.equal(notes.filter(n=>n.body===third).length,1);
      }
      assert.deepEqual(errors,[]);await context.close();
      console.log(width+"px commentary draft storage quota, committed response loss, no blind retry, recovery, deliberate discard and saved note retained PASS");
    }
    const context=await browser.newContext({viewport:{width:1280,height:850}});await context.addCookies([{name:"sb-127-auth-token",value:session(viewer),url:base}]);
    const page=await context.newPage();await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");await page.getByRole("button",{name:"Open commentary for Genesis 1:3",exact:true}).click();await page.getByRole("complementary",{name:"Commentary panel"}).waitFor();assert.equal(await page.getByRole("button",{name:"Add commentary",exact:true}).count(),0);await context.close();
    console.log("Viewer excluded; deliberate retry after precommit loss and known rejection; browser action response loss guarded PASS");
  } else if(neutralStates){
    for(const [width,colorScheme,sepia,forcedColors] of [[320,"light",false,"none"],[390,"dark",false,"none"],[768,"light",true,"none"],[1280,"dark",false,"none"],[1280,"light",false,"active"]]){
      const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,colorScheme,forcedColors,reducedMotion:"reduce",serviceWorkers:"block"});
      await context.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(20000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      const thread=panel.locator("[data-commentary-thread]").first();
      if(await thread.locator('button[aria-controls$="-open"]').getAttribute("aria-expanded")==="false")await thread.locator('button[aria-controls$="-open"]').click();
      if(sepia)await page.evaluate(()=>{document.documentElement.classList.remove("dark");document.documentElement.dataset.theme="sepia";});
      const input=thread.getByRole("textbox",{name:"Write a reply"}), send=thread.getByRole("button",{name:"Send reply",exact:true});
      await send.waitFor();await input.focus();await page.keyboard.press("Tab");await input.focus();
      assert.match(await input.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/Visible to project members.*Never included in book exports/);
      const inspect=()=>send.evaluate(el=>{
        const input=el.closest("form").querySelector("textarea");
        const theme=getComputedStyle(document.documentElement);
        const canvas=document.createElement("canvas");canvas.width=canvas.height=1;const ctx=canvas.getContext("2d");
        const rgb=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3)};
        const lum=value=>rgb(value).map(v=>v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((sum,v,i)=>sum+v*[.2126,.7152,.0722][i],0);
        const contrast=(a,b)=>(Math.max(lum(a),lum(b))+.05)/(Math.min(lum(a),lum(b))+.05);
        const style=getComputedStyle(input), ink=getComputedStyle(el).color, fill=getComputedStyle(el,"::before").backgroundColor;
        return {fill:rgb(fill),neutral:rgb(theme.getPropertyValue("--md-sys-color-secondary-container")),primary:rgb(theme.getPropertyValue("--md-sys-color-primary")),focus:rgb(style.outlineColor),focusToken:rgb(theme.getPropertyValue("--focus-ring")),outline:style.outlineStyle,outlineWidth:parseFloat(style.outlineWidth),focusContrast:contrast(style.outlineColor,style.backgroundColor),glyphContrast:contrast(ink,fill),w:el.clientWidth,h:el.clientHeight};
      });
      assert(await send.isDisabled());const before=await inspect();assert(before.w>=44&&before.h>=44);
      if(forcedColors==="none"){assert.deepEqual(before.fill,before.neutral);assert.notDeepEqual(before.fill,before.primary);assert.deepEqual(before.focus,before.focusToken);assert(before.outline!=="none"&&before.outlineWidth>=1&&before.focusContrast>=3&&before.glyphContrast>=3);}
      else assert(before.outline!=="none"&&before.outlineWidth>=1);
      await input.fill("   ");assert(await send.isDisabled());
      await input.fill("Synthetic ready");assert(await send.isEnabled());const after=await inspect();
      if(forcedColors==="none"){assert.deepEqual(after.fill,after.primary);assert(after.glyphContrast>=3);}
      await input.fill("");assert(await send.isDisabled());
      console.log(width,colorScheme,sepia?"sepia":forcedColors,"neutral disabled, primary enabled, visible neutral focus and touch target PASS",JSON.stringify({before,after}));
      await context.close();
    }
  } else if(process.argv.includes("--route-feedback")){
    for(const width of [320,390,1280]){
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);const page=await context.newPage();page.setDefaultTimeout(20000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      if(width===1280)await page.evaluate(()=>document.documentElement.dir="rtl");
      const search=page.getByRole("combobox",{name:"Search DrashX",exact:true});
      await page.evaluate(()=>{const form=document.createElement("form");form.id="feedback-test-draft";form.dataset.dxAuthoringEditor="";form.dataset.dxAuthoringDirty="true";form.style.height="1px";document.body.append(form);});
      await search.fill("Genesis 2");const before=page.url();await search.press("Enter");
      const confirmation=page.getByRole("dialog",{name:"Leave this editor?"});await confirmation.waitFor();await confirmation.getByRole("button",{name:"Cancel",exact:true}).click();await confirmation.waitFor({state:"hidden"});
      assert.equal(page.url(),before);assert.equal(await search.inputValue(),"Genesis 2");await page.waitForFunction(()=>document.activeElement?.getAttribute("placeholder")==="Search DrashX");
      await page.evaluate(()=>document.querySelector("#feedback-test-draft").dataset.dxAuthoringDirty="false");
      let requests=0,release,received;const gate=new Promise(ok=>release=ok),requestReceived=new Promise(ok=>received=ok);
      const pattern="**/projects/reader-fixture/commentary/genesis/2*";await page.route(pattern,async route=>{requests++;received();await gate;await route.continue();});
      // The chapter's own placeholder, which the prefetched page shows at once; without it, the same shape drawn over the old page.
      const waiting="[data-dx-route-skeleton=page],[data-dx-route-content] [data-reader-workspace][aria-busy=true]",status=page.locator(waiting).filter({visible:true}).first();
      await page.evaluate(waiting=>{
        window.__routePillTiming={start:null,shown:null};
        const input=document.querySelector('[placeholder="Search DrashX"]');
        input.addEventListener("keydown",event=>{if(event.key==="Enter"&&window.__routePillTiming.start===null)window.__routePillTiming.start=performance.now();},{capture:true});
        const observer=new MutationObserver(()=>{if(window.__routePillTiming.start!==null&&window.__routePillTiming.shown===null&&document.querySelector(waiting)){window.__routePillTiming.shown=performance.now()-window.__routePillTiming.start;observer.disconnect();}});
        observer.observe(document.body,{childList:true,subtree:true,characterData:true});
      },waiting);
      const started=Date.now();await search.press("Enter");try{
        await status.waitFor({timeout:2500});assert(Date.now()-started<2500);
        const timing=await page.evaluate(()=>window.__routePillTiming);assert(timing.shown!==null&&timing.shown<600,"the chapter placeholder shows promptly");assert.equal(await page.locator(".route-pending-indicator").count(),0);assert(await status.isVisible());
        assert.equal(await page.locator("[data-dx-route-content]").evaluate(el=>[...el.querySelectorAll("main")].filter(m=>m.getClientRects().length).length),1);assert.equal(await page.getByText("Opening page…",{exact:true}).filter({visible:true}).evaluateAll(all=>all.filter(el=>!el.classList.contains("sr-only")).length),0,"no loading pill over the placeholder");
        if(process.env.DRASHX_SHOTS)await page.screenshot({path:`${process.env.DRASHX_SHOTS}/page-skeleton-${width}.png`});
        await Promise.race([requestReceived,sleep(10000).then(()=>{throw Error("No destination request");})]);await search.press("Enter");await sleep(200);assert(await status.isVisible(),"feedback persists during streamed destination");assert.equal(requests,1,"repeat keyboard input must not duplicate destination");
      }finally{release();}
      await page.waitForURL(url=>url.pathname.endsWith("/commentary/genesis/2"));await page.locator("[data-reader-header-key=\"genesis:2\"][data-reader-active=true]:visible").first().waitFor();await status.waitFor({state:"hidden"});await page.unroute(pattern);
      await context.close();console.log(width,"guarded search draft, Cancel focus, slow route feedback, one request and exact destination PASS");
    }
  } else if(process.argv.includes("--action-feedback")){
    for(const width of [320,390,1280]){
      notes[0].project_commentary_discussions=[{id:301,author_id:editor,body:"Synthetic existing reply",created_at:"2026-12-20T00:00:00Z",resolved_at:null}];
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);const page=await context.newPage();page.setDefaultTimeout(20000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      const thread=panel.locator("[data-commentary-thread]").first();await thread.locator('button[aria-controls$="-open"]').click();const mine=thread.locator('[data-commentary-reply="301"]');await mine.waitFor();
      const options=mine.getByRole("button",{name:"Reply options"});if(width>=768)await options.focus();await options.click();
      const menu=page.getByRole("dialog",{name:"Reply actions"});const remove=menu.getByRole("button",{name:"Delete reply",exact:true});
      for(const reject of [true,false]){
        let release,received;const initialWrites=replyDeleteWrites;const request=new Promise(ok=>received=ok);delayedReplyDelete={reject,received,wait:new Promise(ok=>release=ok)};
        await remove.click();await page.getByRole("dialog",{name:"Delete this reply?"}).getByRole("button",{name:"Delete reply",exact:true}).click();
        const feedback=menu.getByRole("status").filter({hasText:"Deleting reply…"});try{
          await feedback.waitFor();assert(await remove.isDisabled());assert.equal(await menu.locator("fieldset[aria-busy=true]").count(),1);
          await Promise.race([request,sleep(10000).then(()=>{throw Error("No delete request");})]);await remove.dispatchEvent("click");await sleep(200);assert.equal(replyDeleteWrites,initialWrites+1);
        }finally{release();delayedReplyDelete=null;}
        await feedback.waitFor({state:"hidden"});
        if(reject){await menu.getByText("Could not save", {exact:false}).or(menu.getByText("The change could not be saved", {exact:false})).first().waitFor();assert(await mine.isVisible());assert(!await remove.isDisabled());}
      }
      await mine.waitFor({state:"detached"});await context.close();console.log(width,"reply action immediate visible feedback, duplicate gate, rejection preserves item and retry deletes once PASS");
    }
  } else if(process.argv.includes("--workspace-confirmation")){
    for(const width of [320,390,1280]){
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);const page=await context.newPage();page.setDefaultTimeout(20000);
      let native=0;page.on("dialog",async d=>{native++;await d.dismiss();});
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      if(width===1280)await page.evaluate(()=>document.documentElement.dir="rtl");
      // Before opening a second top-layer picker, a draft may exist in the reader.
      await page.evaluate(()=>{const form=document.createElement("form");form.id="synthetic-draft";form.dataset.dxAuthoringEditor="";form.dataset.dxAuthoringDirty="true";form.style.height="1px";document.body.append(form);});
      const selector=page.getByRole("button",{name:"Choose book and chapter: Genesis 1",exact:true}).first();
      await selector.click();const picker=page.getByRole("dialog",{name:"Genesis",exact:true});await picker.waitFor();
      const chapter=picker.getByRole("button",{name:"Chapter 2",exact:true});const previous=page.url();
      await chapter.click();const confirmation=page.getByRole("dialog",{name:"Leave this editor?"});await confirmation.waitFor();
      assert(await confirmation.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>el===document.activeElement));
      assert.equal(await confirmation.evaluate(el=>getComputedStyle(el).direction),width===1280?"rtl":"ltr");
      await page.keyboard.press("Escape");await confirmation.waitFor({state:"hidden"});
      await chapter.evaluate(el=>new Promise(resolve=>requestAnimationFrame(()=>resolve(el===document.activeElement)))).then(focused=>assert(focused));
      assert.equal(page.url(),previous);assert(await picker.isVisible());
      await page.evaluate(()=>document.querySelector("#synthetic-draft").setAttribute("aria-busy","true"));
      await chapter.click();await page.getByText("Wait for your current save to finish.",{exact:true}).filter({visible:true}).first().waitFor();
      assert.equal(await confirmation.count(),0);assert.equal(page.url(),previous);
      await page.evaluate(()=>document.querySelector("#synthetic-draft").removeAttribute("aria-busy"));
      await chapter.click();await confirmation.getByRole("button",{name:"Leave editor",exact:true}).click();
      await page.waitForURL(url=>url.pathname.endsWith("/commentary/genesis/2"));assert.equal(native,0);
      await context.close();console.log(width,"RTL/stacked sticky chapter dirty cancel, focus restoration, pending block, exact affirmative destination PASS");
    }
  } else if(process.argv.includes("--pending-commentary-save")||process.argv.includes("--dirty-commentary-cancel")){
    for (const width of [390,1280]) {
      notes[0].title = "One"; notes[0].body = "Original note."; notes[0].body_doc = null;
      notes[0].commentary_footnotes = [];
      const context = await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page = await context.newPage(); page.setDefaultTimeout(25000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});
      const card=panel.locator("#commentary-101");
      if(width>=768)await card.hover();
      await card.getByRole("button",{name:"Commentary options",exact:true}).click();
      await page.getByRole("dialog",{name:"Commentary actions",exact:true}).getByRole("button",{name:"Edit commentary",exact:true}).click();
      const composer=panel.getByRole("region",{name:"Edit commentary editor",exact:true});
      const body=composer.getByRole("textbox",{name:"Commentary",exact:true});
      const title=composer.getByLabel("Title",{exact:true});
      const form=composer.locator("[data-dx-authoring-editor]");
      const draft=()=>page.evaluate(()=>Object.entries(sessionStorage).filter(([k])=>k.startsWith("drashx:commentary-draft:v1:")&&k.endsWith(":101")).map(([,v])=>JSON.parse(v).draft));
      const gateSave=async(reject,expected)=>{
        let release, received;
        const request=new Promise(resolve=>{received=resolve;});
        delayedSave={reject,received,wait:new Promise(resolve=>{release=resolve;})};
        try{
          await composer.getByRole("button",{name:"Save commentary",exact:true}).click();
          const requested=await Promise.race([request,sleep(15000).then(()=>{throw Error("Fixture did not receive save");})]);
          assert.equal(requested.p_body,expected);
          await page.waitForFunction(()=>document.querySelector("[data-dx-authoring-editor][aria-busy=true]")?.querySelector(".tiptap[aria-labelledby]")?.getAttribute("contenteditable")==="false");
          assert.equal(await body.innerText(),expected);
          assert.equal(await form.locator("fieldset").getAttribute("inert"),"");
          // Try physical keyboard after a forced focus, then a delayed editor command.
          await body.evaluate(el=>el.focus());
          await page.keyboard.type(" MUST NOT CHANGE");
          assert.equal(await body.innerText(),expected);
          await body.evaluate(el=>{ const instance=el.editor; if(!instance)throw Error("TipTap instance missing"); instance.view.dispatch(instance.state.tr.insertText(" BLOCKED",1)); });
          assert.equal(await body.innerText(),expected);
          const stored=await draft();
          assert.equal(stored.length,1);
          assert.match(JSON.stringify(stored[0].document),new RegExp(expected));
          assert.equal(stored[0].title,"Draft title");
        }finally{release();delayedSave=null;}
      };
      if(process.argv.includes("--dirty-commentary-cancel")){
        const openEdit=async()=>{
          if(!await card.isVisible())await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
          if(await composer.isVisible()) return;
          if(width>=768)await card.hover();
          await card.getByRole("button",{name:"Commentary options",exact:true}).click();
          await page.getByRole("dialog",{name:"Commentary actions",exact:true}).getByRole("button",{name:"Edit commentary",exact:true}).click();
          await composer.waitFor();
        };
        await body.waitFor();
        await title.fill("Title only existing note");
        await form.locator("xpath=self::*[@data-dx-authoring-dirty='true']").waitFor();
        await page.waitForFunction(()=>Object.entries(sessionStorage).some(([k,v])=>k.endsWith(":101")&&v.includes("Title only existing note")));
        assert.equal(await body.innerText(),"Original note.");
        await title.fill("One");
        await form.locator("xpath=self::*[@data-dx-authoring-dirty='false']").waitFor();
        await page.waitForFunction(()=>!Object.keys(sessionStorage).some(k=>k.startsWith("drashx:commentary-draft:v1:")&&k.endsWith(":101")));
        await body.fill("Dirty existing body");
        await title.fill("Dirty existing title");
        await page.waitForFunction(()=>document.querySelector("[data-dx-commentary-editor=true]")?.dataset.dxAuthoringDirty==="true");
        await page.waitForFunction(()=>Object.entries(sessionStorage).some(([k,v])=>k.endsWith(":101")&&v.includes("Dirty existing body")));
        if(width<768){
          await panel.getByRole("button",{name:"Back to reader",exact:true}).click();
          await page.getByRole("dialog",{name:"Leave this editor?"}).getByRole("button",{name:"Cancel",exact:true}).click();
          assert(await composer.isVisible());
          assert.equal(await body.innerText(),"Dirty existing body");
          await panel.getByRole("button",{name:"Back to reader",exact:true}).click();
          await page.getByRole("dialog",{name:"Leave this editor?"}).getByRole("button",{name:"Leave editor",exact:true}).click();
          await panel.waitFor({state:"hidden"});
          assert.equal((await draft()).length,1);
          await openEdit();
        }else{
          await page.reload();
          await openEdit();
        }
        const recover=composer.getByRole("button",{name:"Recover draft",exact:true});
        if(await recover.isVisible())await recover.click();
        await body.waitFor();
        assert.equal(await body.innerText(),"Dirty existing body");
        assert.equal(await title.inputValue(),"Dirty existing title");
        await composer.getByRole("button",{name:"Cancel",exact:true}).click();
        const confirm=page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true});
        await confirm.waitFor();
        const keep=confirm.getByRole("button",{name:"Cancel",exact:true});
        assert.equal(await keep.evaluate(el=>el===document.activeElement),true);
        await keep.click();
        await confirm.waitFor({state:"hidden"});
        assert.equal(await body.innerText(),"Dirty existing body");
        assert.equal((await draft()).length,1);
        await composer.getByRole("button",{name:"Cancel",exact:true}).click();
        await confirm.getByRole("button",{name:"Discard draft",exact:true}).click();
        await composer.waitFor({state:"hidden"});
        assert.equal((await draft()).length,0);
        assert.equal(notes[0].body,"Original note.");
        await openEdit();
      }
      await title.fill("Draft title");
      await body.waitFor();
      await body.fill("Delayed first");
      await gateSave(true,"Delayed first");
      await page.getByText(/The change could not be saved/).first().waitFor();
      await page.waitForFunction(()=>document.querySelector("[data-dx-authoring-editor][aria-busy=false]")?.querySelector(".tiptap[aria-labelledby]")?.getAttribute("contenteditable")==="true");
      assert.equal(await body.innerText(),"Delayed first");
      assert.equal(await title.inputValue(),"Draft title");
      assert.equal((await draft()).length,1);
      assert.equal(notes[0].body,"Original note.");
      await body.fill("Retry with changes");
      await gateSave(false,"Retry with changes");
      await composer.waitFor({state:"hidden"});
      assert.equal(notes[0].body,"Retry with changes");
      assert.equal((await draft()).length,0);
      await context.close();
      console.log(width+"px delayed commentary rejection/retry, frozen input and exact draft clearing PASS");
    }
  } else if(process.argv.includes("--footnote-italics")){
    for(const width of [320,390,768,1280]){
      const plain="Book Title — λόγος שָׁלוֹם";
      notes[0].body="Legacy commentary {{fn:1}}.";
      notes[0].body_doc=null;
      notes[0].commentary_footnotes=[{sort_order:1,body:plain},{sort_order:2,body:"Literal *asterisks*"}];
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===768?"dark":"light"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(25000);
      const errors=[];page.on("pageerror",error=>errors.push(error.message));
      const url=base+"/projects/reader-fixture/commentary/genesis/1";
      const open=async()=>{
        await page.goto(url);
        await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
        const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});
        const card=panel.locator("#commentary-101");
        await card.waitFor();
        return {panel,card};
      };
      let {panel,card}=await open();
      const edit=async()=>{
        if(width>=768)await card.hover();
        await card.getByRole("button",{name:"Editor options",exact:true}).click();
        await page.getByRole("dialog",{name:"Commentary actions",exact:true}).getByRole("button",{name:"Edit commentary",exact:true}).click();
        const edit=panel.getByRole("region",{name:"Edit commentary editor",exact:true});
        await edit.getByText("Footnotes (2)",{exact:true}).click();
        return edit;
      };
      let composer=await edit();
      await composer.getByRole("button",{name:"Edit footnote 1",exact:true}).click();
      const modal=page.getByRole("dialog",{name:"Edit footnote",exact:true});
      const textbox=modal.getByRole("textbox",{name:"Footnote text",exact:true});
      const italic=modal.getByRole("button",{name:"Italic",exact:true});
      await textbox.waitFor();
      assert.equal(await textbox.evaluate(el=>getComputedStyle(el).fontWeight),"400");
      assert.equal(await textbox.innerText(),plain);
      assert.equal(await italic.getAttribute("aria-pressed"),"false");
      const bounds=await italic.boundingBox();assert(bounds&&bounds.width>=44&&bounds.height>=44);
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Footnote text");
      await textbox.evaluate(el=>{
        const text=el.querySelector("p").firstChild;
        const range=document.createRange();
        range.setStart(text,0);range.setEnd(text,10);
        const selection=window.getSelection();
        selection.removeAllRanges();selection.addRange(range);
      });
      await page.waitForFunction(()=>window.getSelection()?.toString()==="Book Title");
      if(width<768)await italic.tap();else await italic.click();
      const italicized=textbox.locator("em");await italicized.waitFor();
      assert.equal(await italicized.innerText(),"Book Title");
      assert.equal(await italicized.evaluate(el=>getComputedStyle(el).fontStyle),"italic");
      await modal.getByRole("button",{name:"Save footnote",exact:true}).click();
      await modal.waitFor({state:"hidden"});
      await composer.locator("em:visible").filter({hasText:"Book Title"}).waitFor();
      await composer.getByRole("button",{name:"Save commentary",exact:true}).click();
      await composer.waitFor({state:"hidden"});
      assert.match(notes[0].commentary_footnotes[0].body,/Book Title/);
      assert.equal(notes[0].commentary_footnotes[1].body,"Literal *asterisks*");
      ({panel,card}=await open());
      await card.locator("em").filter({hasText:"Book Title"}).waitFor();
      assert(await card.getByText("Literal *asterisks*",{exact:false}).isVisible());
      composer=await edit();
      await composer.getByRole("button",{name:"Edit footnote 1",exact:true}).click();
      await textbox.locator("em").filter({hasText:"Book Title"}).waitFor();
      await modal.getByRole("button",{name:"Cancel",exact:true}).click();
      await modal.waitFor({state:"hidden"});
      await composer.getByRole("button",{name:"Add footnote",exact:true}).click();
      const fresh=page.getByRole("dialog",{name:"Add footnote",exact:true});
      const freshText=fresh.getByRole("textbox",{name:"Footnote text"});
      await freshText.press("Control+z");
      assert.equal((await freshText.innerText()).trim(),"","Undo does not leak another note");
      await freshText.fill("New source");
      await freshText.press("Escape");
      await fresh.waitFor({state:"hidden"});
      assert(await composer.isVisible());
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      assert.deepEqual(errors,[]);
      console.log(width+"px footnote normal weight, accessible inline italic, save/reopen reader, unchanged legacy note, undo isolation and Escape PASS");
      await context.close();
    }
  } else if(process.argv.includes("--unlinked-footnote-dialog")){
    for(const width of [320,390,768,1280]){
      notes[0].body="Legacy commentary.";
      notes[0].body_doc=null;
      notes[0].commentary_footnotes=[{sort_order:7,body:"Legacy unlinked footnote"},{sort_order:8,body:"Retained footnote"}];
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===768?"dark":"light",forcedColors:width===1280?"active":"none"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary",exact:true}):page.getByRole("complementary",{name:"Commentary panel"});
      const card=panel.locator("#commentary-101");
      if(width>=768)await card.hover();
      await card.getByRole("button",{name:"Editor options",exact:true}).click();
      await page.getByRole("dialog",{name:"Commentary actions",exact:true}).getByRole("button",{name:"Edit commentary",exact:true}).click();
      const edit=panel.getByRole("region",{name:"Edit commentary editor",exact:true});
      await edit.getByText("Footnotes (2)",{exact:true}).click();
      const remove=edit.getByRole("button",{name:"Delete unlinked footnote 7",exact:true});
      await remove.click();
      const confirmation=page.getByRole("dialog",{name:"Delete this footnote?",exact:true});
      await confirmation.waitFor();
      const cancel=confirmation.getByRole("button",{name:"Cancel",exact:true});
      assert(await cancel.evaluate(e=>e===document.activeElement));
      assert((await cancel.boundingBox()).height>=44);
      await cancel.click();
      await confirmation.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Delete unlinked footnote 7");
      await remove.click();
      await confirmation.waitFor();
      await page.keyboard.press("Escape");
      await confirmation.waitFor({state:"hidden"});
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Delete unlinked footnote 7");
      assert(await remove.isVisible());
      assert.equal(notes[0].commentary_footnotes.length,2);
      await remove.click();
      await confirmation.getByRole("button",{name:"Delete",exact:true}).click();
      await confirmation.waitFor({state:"hidden"});
      await edit.getByText("Footnotes (1)",{exact:true}).waitFor();
      assert.equal(await remove.count(),0);
      assert(await edit.getByText("Retained footnote",{exact:true}).isVisible());
      await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Add footnote");
      assert.equal(notes[0].commentary_footnotes.length,2);
      await edit.getByRole("button",{name:"Save commentary",exact:true}).click();
      await edit.waitFor({state:"hidden"});
      assert.deepEqual(notes[0].commentary_footnotes,[{sort_order:1,body:"Retained footnote"}]);
      console.log(width+"px shared dialog Cancel/Escape, focus restoration, confirmed draft removal and saved retained footnote PASS");
      await context.close();
    }
  }else if(process.argv.includes("--qa-pane-transition")){
    const width=390,context=await browser.newContext({viewport:{width,height:850},hasTouch:true,isMobile:true,reducedMotion:"no-preference"});
    await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
    const page=await context.newPage();page.setDefaultTimeout(15000);
    await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
    const verse=page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true});
    const pane=page.getByRole("dialog",{name:"Commentary",exact:true});
    await verse.click();await pane.waitFor();
    const initial=await pane.boundingBox();
    console.log("Initial animated drawer x",initial?.x);
    await verifySettledPhoneCommentary(page,pane,width);
    await pane.getByRole("button",{name:"Back to reader",exact:true}).click();
    await pane.waitFor({state:"hidden"});
    assert.equal(new URL(page.url()).pathname,"/projects/reader-fixture/commentary/genesis/1");
    await verse.click();await pane.waitFor();await verifySettledPhoneCommentary(page,pane,width);
    console.log("Actual animated 390px drawer geometry, Back passage and reopen PASS");
    await context.close();
  }else if(paneSwitcher){
    for(const width of [320,390,430]){
      const startCount=inserts.length;const context=await browser.newContext({viewport:{width,height:850},hasTouch:true,isMobile:true,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1?v=1");
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).tap();
      const pane=page.getByRole("dialog",{name:"Commentary",exact:true});await pane.waitFor();
      const trigger=pane.locator("[data-studio-project-context]").getByRole("button",{name:"Project menu, current: Reader fixture",exact:true});const h=await pane.locator("[data-studio-sheet-heading]").boundingBox(),b=await trigger.boundingBox();assert(h&&b&&Math.abs(h.y+h.height/2-b.y-b.height/2)<4&&b.x>=h.x+h.width-1&&b.height>=44,"compact 44px project switcher inline with title");assert.equal(await pane.locator("[data-studio-project-context]").count(),1);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await trigger.tap();
      const menu=page.getByRole("dialog",{name:"Projects",exact:true});await menu.waitFor();await menu.locator('[data-current-project="reader-fixture"] [aria-current="true"]').getByText("Reader fixture",{exact:true}).waitFor();
      assert.match(await menu.getByRole("link",{name:"Second reader fixture",exact:true}).getAttribute("href"),/second-reader-fixture\/commentary\/genesis\/1\?v=1/);
      await page.keyboard.press("Escape");await menu.waitFor({state:"hidden"});assert(await pane.isVisible());assert(await trigger.evaluate(el=>el===document.activeElement));
      await pane.getByRole("button",{name:/^Add commentary/}).first().tap();
      const composer=pane.getByRole("region",{name:"Add commentary editor"});await composer.waitFor();const title=composer.getByLabel("Title",{exact:true});await composer.getByRole("textbox",{name:"Commentary",exact:true}).waitFor();await title.fill("Keep this unsaved draft");
      // No prose transaction: title-only must be recognized and persisted.
      await composer.locator("[data-dx-authoring-editor][data-dx-authoring-dirty=true]").waitFor();
      await page.waitForFunction(()=>Object.entries(sessionStorage).some(([key,value])=>key.startsWith("drashx:commentary-draft:v1:")&&value.includes("Keep this unsaved draft")));
      const writerTrigger=composer.getByRole("button",{name:"Project menu, current: Reader fixture",exact:true}).or(trigger).filter({visible:true});await writerTrigger.click();await menu.waitFor();
      const secondLink=menu.getByRole("link",{name:"Second reader fixture",exact:true});const before=page.url();
      await secondLink.click();const confirm=page.getByRole("dialog",{name:"Leave this editor?"});await confirm.waitFor();assert(await confirm.getByRole("button",{name:"Cancel",exact:true}).evaluate(el=>el===document.activeElement));await page.keyboard.press("Escape");await confirm.waitFor({state:"hidden"});await page.waitForFunction(()=>document.activeElement?.textContent?.includes("Second reader fixture"));assert.equal(page.url(),before);assert.equal(await title.inputValue(),"Keep this unsaved draft");assert(await menu.isVisible());
      await secondLink.click();await confirm.getByRole("button",{name:"Leave editor",exact:true}).click();await page.waitForURL(/second-reader-fixture\/commentary\/genesis\/1/);assert.equal(new URL(page.url()).searchParams.get("v"),"1");assert.equal(inserts.length,startCount);
      if(width===320){
        await page.goto(base+"/projects/reader-fixture/commentary/genesis/1?v=2");await page.getByRole("button",{name:"Open commentary for Genesis 1:2",exact:true}).tap();
        const savingPane=page.getByRole("dialog",{name:"Commentary",exact:true});await savingPane.waitFor();await savingPane.getByRole("button",{name:/^Add commentary/}).first().tap();const savingEditor=savingPane.getByRole("region",{name:"Add commentary editor"});await savingEditor.waitFor();await savingEditor.getByLabel("Title",{exact:true}).fill("Synthetic pending save");await savingEditor.getByRole("textbox",{name:"Commentary",exact:true}).fill("Synthetic pending body");
        let release;paneSaveGate=new Promise(resolve=>{release=resolve;});try{
          await savingEditor.getByRole("button",{name:"Save commentary",exact:true}).click();await savingEditor.locator('[data-dx-authoring-editor][aria-busy="true"]').waitFor();
          const busyTrigger=savingEditor.getByRole("button",{name:"Project menu, current: Reader fixture",exact:true}).or(savingPane.locator("[data-studio-project-context]").getByRole("button",{name:"Project menu, current: Reader fixture",exact:true})).filter({visible:true});await busyTrigger.click();await menu.waitFor();
          const location=page.url();const confirmations=[];const unexpected=d=>{confirmations.push(d.message());d.dismiss();};page.on("dialog",unexpected);await menu.getByRole("link",{name:"Second reader fixture",exact:true}).click();await menu.getByText("Wait for your current save to finish.",{exact:true}).waitFor();assert.equal(page.url(),location);assert.deepEqual(confirmations,[]);assert.equal(await page.getByRole("dialog",{name:"Leave this editor?"}).count(),0);page.off("dialog",unexpected);
        }finally{release();paneSaveGate=null;}
        await savingEditor.waitFor({state:"hidden"});assert.equal(inserts.length,startCount+1);
      }
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1/introductions/81?mode=edit");
      await page.getByRole("button",{name:"Project menu, current: Reader fixture",exact:true}).filter({visible:true}).click();await menu.waitFor();
      assert.equal(await menu.getByRole("link",{name:"Second reader fixture",exact:true}).getAttribute("href"),"/projects/second-reader-fixture/articles");
      await page.keyboard.press("Escape");await menu.waitFor({state:"hidden"});await context.close();
      console.log(width,"pane project switching, nested Escape, canceled draft navigation, exact passage and article manager destination PASS");
    }
  } else if(process.argv.includes("--panel-initial-focus")){
    for(const width of [320,390]){
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      const verse=page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true});
      const check=async(title)=>{
        const panel=page.getByRole("dialog",{name:title,exact:true});await panel.waitFor();
        const header=panel.locator("[data-studio-sheet-heading]");
        assert(await panel.locator("[data-studio-project-context]").getByRole("button",{name:"Project menu, current: Reader fixture",exact:true}).isVisible());
        const back=panel.getByRole("button",{name:"Back to reader",exact:true});
        assert.equal(await header.evaluate(el=>el===document.activeElement),true);
        assert.equal(await back.evaluate(el=>el.matches(":focus-visible")),false);
        assert.equal(await back.evaluate(el=>getComputedStyle(el).outlineStyle),"none");
        await page.keyboard.press("Tab");
        assert.equal(await back.evaluate(el=>el===document.activeElement&&el.matches(":focus-visible")),true);
        assert.equal(await back.evaluate(el=>parseFloat(getComputedStyle(el).outlineWidth)>=2),true);
        await page.keyboard.press("Enter");await panel.waitFor({state:"hidden"});
      };
      await verse.tap();await check("Commentary");
      await verse.tap();const writingPanel=page.getByRole("dialog",{name:"Commentary",exact:true});await writingPanel.waitFor();
      await writingPanel.getByRole("button",{name:/^Add commentary/}).first().click();
      const composer=writingPanel.getByRole("region",{name:"Add commentary editor"});await composer.waitFor();
      if(await composer.getAttribute("data-studio-expanded-editor")!==null)assert(await composer.locator("[data-studio-expanded-project-context]").getByRole("button",{name:"Project menu, current: Reader fixture",exact:true}).isVisible());
      else assert(await writingPanel.locator("[data-studio-project-context]").isVisible());
      await composer.getByRole("button",{name:"Cancel",exact:true}).click();await composer.waitFor({state:"hidden"});
      await writingPanel.getByRole("button",{name:"Back to reader"}).click();await writingPanel.waitFor({state:"hidden"});
      await page.getByRole("button",{name:/^View articles for Genesis 1$/}).tap();await check("Articles");
      await verse.focus();await page.keyboard.press("Enter");await check("Commentary");
      assert.equal(await verse.evaluate(el=>el===document.activeElement),true);
      console.log(width,"touch Commentary/Articles neutral Back, keyboard focus and restoration PASS");await context.close();
    }
  } else if (process.argv.includes("--position-conflict")) {
    for(const [width,forcedColors] of [[390,"none"],[1280,"none"],[1280,"active"]]){
      notes.splice(2);inserts.length=0;
      const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,forcedColors,reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      await panel.getByRole("button",{name:"Add commentary",exact:true}).click();
      const region=panel.getByRole("region",{name:"Add commentary editor"});
      const draft="Retain this positional draft";
      await region.getByRole("textbox",{name:"Commentary",exact:true}).fill(draft);
      rejectNext=true;
      const save=region.getByRole("button",{name:"Save commentary",exact:true});await save.click();
      const menu=region.getByRole("combobox",{name:"Choose a new position",exact:true});await menu.waitFor();
      assert.equal(await region.getByRole("textbox",{name:"Commentary",exact:true}).textContent(),draft);
      assert(await save.isDisabled());await page.waitForFunction(()=>document.activeElement?.getAttribute("aria-label")==="Choose a new position");assert.equal(await menu.evaluate(el=>el===document.activeElement),true);
      if(forcedColors==="none"){
        assert.match(await menu.innerText(),/Choose a position/);
        await menu.click();await page.getByRole("listbox",{name:"Choose a new position"}).waitFor();
        if(width>=768){await page.keyboard.press("Escape");assert.equal(await menu.getAttribute("aria-expanded"),"false");assert(await region.isVisible());await menu.press("End");await menu.press("Enter");}
        else await page.getByRole("option",{name:"Add commentary after the last note",exact:true}).tap();
      }else await selectMenuValue(menu,"102-end");
      await save.click();await region.waitFor({state:"hidden"});assert.equal(inserts.at(-1).p_previous,102);assert.equal(inserts.at(-1).p_next,null);assert.equal(notes.at(-1).body,draft);
      console.log(width,forcedColors,"stale position menu, preserved draft, focus, escape, save PASS");await context.close();
    }
  } else if (replyOnly) {
    for (const {width,colorScheme="light",forcedColors="none"} of [{width:320},{width:390},{width:1280},{width:390,colorScheme:"dark"},{width:1280,forcedColors:"active"}]) {
      const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme,forcedColors});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(15000);
      notes[0].project_commentary_discussions=[
        {id:301,author_id:editor,body:"My sample reply",created_at:"2026-12-20T00:00:00Z",resolved_at:null},
        {id:302,author_id:viewer,body:"Other resolved reply",created_at:"2026-12-20T00:00:00Z",resolved_at:"2026-12-20T01:00:00Z"},
      ];
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      const thread=panel.locator("[data-commentary-thread]").first(), summary=thread.locator('button[aria-controls$="-open"]');
      await summary.click();
      const mine=thread.locator('[data-commentary-reply="301"]'), other=thread.locator('[data-commentary-reply="302"]');
      await mine.waitFor();
      const settled=thread.locator('button[aria-controls$="-resolved"]');
      assert.equal(await settled.getAttribute("aria-label"),"1 resolved reply");assert.equal(await other.isVisible(),false);
      const options=mine.getByRole("button",{name:"Reply options"}), resolve=mine.getByRole("button",{name:"Resolve reply",exact:true});
      const opacity=el=>el.evaluate(e=>getComputedStyle(e).opacity);
      await page.mouse.move(2,2);await summary.evaluate(e=>e.blur());
      await settled.click();assert.equal(await mine.isVisible(),false);await page.mouse.move(2,2);
      assert.equal(await opacity(other.getByRole("button",{name:"Resolved, mark as unresolved"})),"1");
      await summary.click();await page.mouse.move(2,2);await summary.evaluate(e=>e.blur());
      assert.equal(await opacity(options),width>=768?"0":"1");
      assert.equal(await opacity(resolve),width>=768?"0":"1");
      if(width>=768){await options.focus();assert.equal(await opacity(options),"1");await options.press("Enter");}else await options.tap();
      const menu=page.getByRole("dialog",{name:"Reply actions"});
      await menu.getByRole("button",{name:"Edit reply"}).click();
      const editReply=mine.getByRole("textbox",{name:"Reply text"});await editReply.waitFor();
      assert.match(await editReply.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/Visible to project members.*Never included in book exports/);
      await editReply.fill("Updated scratch reply");
      await mine.getByRole("button",{name:"Save reply"}).click();
      await mine.getByText("Updated scratch reply",{exact:true}).waitFor();
      assert.equal(await summary.getAttribute("aria-expanded"),"true");
      if(width>=768)await mine.hover();
      await mine.getByRole("button",{name:"Resolve reply",exact:true}).click();
      await mine.waitFor({state:"hidden"});assert.equal(await settled.getAttribute("aria-label"),"2 resolved replies");await settled.click();
      await mine.getByRole("button",{name:"Resolved, mark as unresolved",exact:true}).waitFor();
      await page.mouse.move(2,2);assert.equal(await opacity(mine.getByRole("button",{name:"Resolved, mark as unresolved"})),"1");
      await mine.getByRole("button",{name:"Resolved, mark as unresolved"}).click();await page.getByRole("dialog",{name:"Do you want to mark this as unresolved?"}).getByRole("button",{name:"Mark as unresolved",exact:true}).click();
      await mine.waitFor({state:"hidden"});await summary.click();
      await mine.getByRole("button",{name:"Resolve reply",exact:true}).waitFor();
      await settled.click();if(width>=768)await other.hover();
      await other.getByRole("button",{name:"Reply options"}).click();await menu.waitFor();assert.equal(await menu.getByRole("button",{name:"Edit reply"}).count(),0,"a resolved reply is read-only");
      await page.keyboard.press("Escape");await menu.waitFor({state:"detached"});assert.equal(await panel.isVisible(),true,"Escape closes only the menu");
      await other.getByRole("button",{name:"Resolved, mark as unresolved"}).click();await page.getByRole("dialog",{name:"Do you want to mark this as unresolved?"}).getByRole("button",{name:"Mark as unresolved",exact:true}).click();
      await settled.waitFor({state:"detached"});assert.equal(await summary.getAttribute("aria-expanded"),"true");if(width>=768)await other.hover();
      await other.getByRole("button",{name:"Reply options"}).click();
      await menu.getByRole("button",{name:"Edit reply"}).click();
      await page.getByRole("dialog",{name:"Edit someone else’s reply?"}).getByRole("button",{name:"Cancel"}).click();
      assert.equal(await other.getByRole("textbox",{name:"Reply text"}).count(),0);
      const send=thread.getByRole("button",{name:"Send reply",exact:true});
      const icon=send.locator("svg");
      assert.equal(await send.isDisabled(),true);
      const box=await send.boundingBox(), glyph=await icon.boundingBox();
      assert(box && glyph && box.width>=44 && box.height>=44 && glyph.width>=18 && glyph.height>=18,"visible send icon and touch target");
      const iconContrast=() => send.evaluate(button=>{
        const svg=button.querySelector("svg"), style=getComputedStyle(svg);
        const canvas=document.createElement("canvas");canvas.width=canvas.height=1;const ctx=canvas.getContext("2d");
        const color=value=>{ctx.clearRect(0,0,1,1);ctx.fillStyle=value;ctx.fillRect(0,0,1,1);return [...ctx.getImageData(0,0,1,1).data].slice(0,3).map(x=>x/255);};
        const lum=rgb=>rgb.map(x=>x<=.04045?x/12.92:Math.pow((x+.055)/1.055,2.4)).reduce((sum,x,i)=>sum+x*[.2126,.7152,.0722][i],0);
        const fg=lum(color(style.color)),bg=lum(color(getComputedStyle(button,"::before").backgroundColor));
        return (Math.max(fg,bg)+.05)/(Math.min(fg,bg)+.05);
      });
      assert(await iconContrast()>=3,"disabled send glyph contrast");
      if(process.env.DRASHX_REPLY_SHOTS)await send.screenshot({path:process.env.DRASHX_REPLY_SHOTS+`/reply-disabled-${width}-${colorScheme}-${forcedColors}.png`});
      await thread.getByRole("textbox",{name:"Write a reply"}).fill("   ");
      assert.equal(await send.isDisabled(),true);
      await thread.getByRole("textbox",{name:"Write a reply"}).fill("Posted scratch reply");
      assert.equal(await send.isEnabled(),true);
      assert(await iconContrast()>=3,"enabled send glyph contrast");
      if(process.env.DRASHX_REPLY_SHOTS)await send.screenshot({path:process.env.DRASHX_REPLY_SHOTS+`/reply-enabled-${width}-${colorScheme}-${forcedColors}.png`});
      await send.click();
      await thread.getByText("Posted scratch reply",{exact:true}).waitFor();
      assert.equal(await thread.getByRole("textbox",{name:"Write a reply"}).inputValue(),"");
      assert.equal(await send.isDisabled(),true);
      const added=thread.locator("[data-commentary-reply]").filter({hasText:"Posted scratch reply"});
      if(width>=768)await added.hover();
      await added.getByRole("button",{name:"Reply options"}).click();
      await menu.getByRole("button",{name:"Delete reply"}).click();
      await page.getByRole("dialog",{name:"Delete this reply?"}).getByRole("button",{name:"Delete reply",exact:true}).click();
      await added.waitFor({state:"detached"});
      assert.equal(await summary.getAttribute("aria-expanded"),"true");
      await summary.click();assert.equal(await summary.getAttribute("aria-expanded"),"false");
      await summary.click();await mine.getByText("Updated scratch reply").waitFor();
      console.log(width,colorScheme,forcedColors,"reply thread open/close, hover/focus, resolved status, edit, post and delete PASS");
      await context.close();
    }
  } else if (hoverOnly) {
    for (const width of [390,1280]) {
      const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true}).click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      const card=panel.locator("[data-commentary-card]").first(), menu=card.getByRole("button",{name:"Commentary options"});
      const controls=card.locator("[data-commentary-card-actions]");
      const gap=panel.locator("[data-commentary-gap]").nth(1), add=gap.locator("button");
      await card.waitFor();
      const opacity=el=>el.evaluate(e=>getComputedStyle(e).opacity);
      await page.mouse.move(2,2);
      if(width>=768){
        assert.equal(await opacity(controls),"0");assert.equal(await opacity(add),"0");
        const before=await card.boundingBox();
        await card.hover();assert.equal(await opacity(controls),"1");
        assert.deepEqual(await card.boundingBox(),before);
        await menu.click();await page.getByRole("dialog",{name:"Commentary actions"}).waitFor();
        await page.keyboard.press("Escape");assert.equal(await menu.evaluate(e=>e===document.activeElement),true);
        await menu.evaluate(e=>e.blur());await page.mouse.move(2,2);
        await add.focus();assert.equal(await opacity(add),"1");
        await add.evaluate(e=>e.blur());await gap.hover();assert.equal(await opacity(add),"1");
      }else{
        assert.equal(await opacity(controls),"1");assert.equal(await opacity(add),"1");
      }
      if(width>=768)await add.click();else await add.tap();
      const region=panel.getByRole("region",{name:"Add commentary editor"});
      await region.getByText("Insert between notes 1 and 2",{exact:true}).waitFor();
      await region.getByRole("button",{name:"Cancel",exact:true}).click();await region.waitFor({state:"hidden"});
      await panel.getByRole("button",{name:"Add commentary",exact:true}).click();
      await region.getByRole("textbox",{name:"Title"}).waitFor();assert.equal(await region.getByText(/^Insert /).count(),0,"the usual place needs no explanation");
      await region.getByRole("button",{name:"Cancel",exact:true}).click();await region.waitFor({state:"hidden"});
      console.log(width,"hover/focus, touch controls, compact add, positions PASS");
      await context.close();
    }
  } else if (advancedOnly) {
    for (const [width,height] of [[390,650],[1280,720],[1280,900]]) {
      const context=await browser.newContext({viewport:{width,height},hasTouch:width<768,reducedMotion:"reduce"});
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page=await context.newPage();
      page.setDefaultTimeout(15000);
      await page.goto(base+"/projects/reader-fixture/commentary/genesis/1");
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      const verse=page.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true});
      await verse.click();
      const panel=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      const beforeNote=panel.getByRole("button",{name:"Add commentary before the first note",exact:true});
      if(width>=768){await beforeNote.focus();await beforeNote.press("Enter");}else await beforeNote.click();
      const region=panel.getByRole("region",{name:"Add commentary editor"});
      await region.getByRole("textbox",{name:"Title"}).fill("Advanced layout "+width+" "+height);
      await region.getByRole("textbox",{name:"Commentary",exact:true}).fill("Draft with advanced controls.");
      const advanced=region.getByRole("button",{name:"Editor options",exact:true});
      const scrollY=await page.evaluate(()=>window.scrollY);
      if(width<768) await advanced.tap();else {await advanced.focus();await advanced.press("Enter");}
      const type=region.getByRole("combobox",{name:"Type",exact:true});
      const nativeType=region.locator('select[name="style"]');
      const end=region.locator('[name="end"]');
      await type.waitFor();
      await page.waitForFunction(()=>{const e=document.querySelector('[data-studio-expanded-editor] [id$="-options"]:not([hidden]) [name="end"]');if(!e)return false;const r=e.getBoundingClientRect(), s=e.closest("[data-studio-expanded-editor]").getBoundingClientRect();return r.bottom<=Math.min(s.bottom,innerHeight)+1&&r.top>=s.top;});
      const geometry=await region.evaluate(el=>{const details=el.querySelector('[id$="-options"]'),footer=el.querySelector("[data-studio-editor-actions]");return {fields:details.getBoundingClientRect().top,footer:footer.getBoundingClientRect().bottom,position:getComputedStyle(footer).position};});
      assert(geometry.fields>=geometry.footer-1,JSON.stringify(geometry));
      assert.notEqual(geometry.position,"sticky");
      assert.equal(await page.evaluate(()=>window.scrollY),scrollY,"reader remains in place");
      if(width>=768){await region.getByRole("button",{name:"Save commentary",exact:true}).press("Tab");assert.equal(await type.evaluate(e=>e===document.activeElement),true);await type.press("Tab");assert.equal(await end.evaluate(e=>e===document.activeElement),true);}
      await type.click();await page.getByRole("listbox",{name:"Type",exact:true}).getByRole("option",{name:"Boxed",exact:true}).click();if(await end.evaluate(e=>e.tagName==="SELECT")){await region.getByRole("combobox",{name:"Ending verse"}).click();await page.getByRole("listbox",{name:"Ending verse"}).getByRole("option",{name:"2",exact:true}).click();}else await end.fill("2");
      await advanced.click();await advanced.click();
      assert.equal(await nativeType.inputValue(),"note");assert.equal(await end.inputValue(),"2");
      const before=inserts.length;
      await region.getByRole("button",{name:"Save commentary",exact:true}).click();
      await region.waitFor({state:"hidden"});
      assert.equal(inserts.length,before+1);assert.equal(inserts.at(-1).p_style,"note");assert.equal(inserts.at(-1).p_end,2);
      if(width>=768){await beforeNote.focus();await beforeNote.press("Enter");}else await beforeNote.click();
      await region.getByRole("textbox",{name:"Commentary",exact:true}).fill("Cancel this draft");
      await region.getByRole("button",{name:"Editor options",exact:true}).click();
      await region.getByRole("button",{name:"Cancel",exact:true}).click();
      await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
      await region.waitFor({state:"hidden"});
      assert.equal(inserts.length,before+1);
      console.log(width,height,"Advanced fields visible, non-overlapping, keyboard/tap, save and cancel PASS");
      await context.close();
    }
  } else if (boundaryOnly) {
    for (const [width, start] of latePrepend ? [[1280,2]] : [[1280,2],[1280,1],[390,2]]) {
      const context = await browser.newContext({ viewport:{width,height:900}, hasTouch:width<768, reducedMotion:"reduce" });
      await context.addCookies([{name:"sb-127-auth-token",value:session(editor),url:base}]);
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      const requests=[];
      page.on("framenavigated", frame => { if(frame===page.mainFrame()) requests.push(["navigate",new URL(frame.url()).pathname]); });
      page.on("request", req => { if(req.url().startsWith(base) && (req.method()==="POST" || req.isNavigationRequest() || new URL(req.url()).searchParams.has("_rsc"))) requests.push([req.method(),new URL(req.url()).pathname]); });
      const chapterPath = chapter => "/projects/reader-fixture/commentary/genesis/"+chapter;
      await page.goto(base+chapterPath(start));
      await page.locator("[data-reader-workspace]:not([aria-busy])").waitFor();
      await page.waitForFunction(() => history.state?.__NA === true && document.querySelector("[data-reader-chapter]"));
      const chapter = number => page.locator(`[data-reader-workspace]:not([aria-busy]) [data-reader-chapter][data-chapter="${number}"]`);
      if(start===1) {
        await chapter(1).locator('[data-reading-verse="10"]').scrollIntoViewIfNeeded();
      } else if (!latePrepend) {
        await chapter(1).waitFor({ state:"attached", timeout:15000 });
      }
      const verse = chapter(2).getByRole("button",{name:"Open commentary for Genesis 2:2",exact:true});
      await verse.waitFor();
      await chapter(2).evaluate(el=>window.scrollTo({top:window.scrollY+el.getBoundingClientRect().top+80,behavior:"instant"}));
      await page.waitForURL(url => url.pathname===chapterPath(2));
      await verse.scrollIntoViewIfNeeded();
      await page.waitForURL(url => url.pathname===chapterPath(2));
      if(width<768) await verse.tap(); else await verse.click();
      const panel = width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});
      await panel.getByText("Genesis 2:2",{exact:true}).waitFor();
      await panel.getByRole("button",{name:/^Add commentary/}).first().click();
      const editorPane=panel.getByRole("region",{name:"Add commentary editor"});
      const body=`Boundary save ${width} ${start}`;
      await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).fill(body);
      const position = async () => page.evaluate(() => ({
        path:location.pathname, y:window.scrollY,
        selected:document.querySelector('button.verse-commentary-trigger[aria-pressed="true"]')?.id,
      }));
      const before=await position();
      assert.equal(before.path,chapterPath(2));
      assert.equal(before.selected,"Gen.2.2-commentary-trigger");
      const prior=inserts.length;
      if (latePrepend) {
        // A late previous chapter can arrive while the save is in flight.
        await page.evaluate(() => window.scrollBy(0, 100));
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        await chapter(2).evaluate(el => {
          const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
          window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - (Number.isFinite(header) ? header : 72) - 17, behavior:"instant"});
        });
        for (let i=0;i<50 && !previousRequested;i++) await sleep(50);
        assert.ok(previousRequested, "previous chapter request must be outstanding before Save");
        assert.equal(await chapter(1).count(),0);
        const anchor = await chapter(2).evaluate(el=>el.getBoundingClientRect().top);
        await editorPane.getByRole("button",{name:"Save commentary",exact:true}).click();
        releasePrevious();
        await chapter(1).waitFor({state:"attached"});
        await editorPane.waitFor({state:"hidden"});
        await panel.getByText(body,{exact:true}).waitFor();
        assert.equal((await position()).path,chapterPath(2));
        assert.equal((await position()).selected,"Gen.2.2-commentary-trigger");
        assert.ok(Math.abs((await chapter(2).evaluate(el=>el.getBoundingClientRect().top))-anchor)<=1);
        assert.equal(inserts.length,prior+1);
        assert.equal(inserts.at(-1).p_verse,102);
        console.log("Desktop late prepend during Save preserved chapter, verse, relative anchor, and a single insert");
        await context.close();
        continue;
      }
      await editorPane.getByRole("button",{name:"Save commentary",exact:true}).click();
      await editorPane.waitFor({state:"hidden"});
      try { await panel.getByText(body,{exact:true}).waitFor(); } catch (error) {
        console.error(JSON.stringify({ width, start, before, after:await position(), requests, added:inserts.length-prior }));
        throw error;
      }
      assert.equal(inserts.length, prior+1);
      assert.equal(inserts.at(-1).p_verse,102);
      assert.equal(new URL(page.url()).pathname,chapterPath(2));
      assert.deepEqual(await position(),before);
      if (width === 1280 && start === 2) {
        // Stage placed the active chapter just below the read line after the
        // previous chapter was prepended, with only the gap on the read line.
        // Do not label fully offscreen Chapter 1 as the current passage.
        const adjust = async offset => {
          await chapter(2).evaluate((el, offset) => {
            const header = Number.parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height"));
            const threshold = (Number.isFinite(header) ? header : 72) + 16;
            window.scrollTo({top: window.scrollY + el.getBoundingClientRect().top - threshold - offset, behavior:"instant"});
          }, offset);
          await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        };
        await adjust(1);
        assert.equal((await position()).path, chapterPath(2), "chapter gap must not select the prior offscreen chapter");
        await adjust(100);
        await page.waitForURL(url => url.pathname === chapterPath(1));
        await adjust(-10);
        await page.waitForURL(url => url.pathname === chapterPath(2));
        await verse.click();
        await panel.getByText(body,{exact:true}).waitFor();
      }
      if(width<768) {
        await panel.getByRole("button",{name:"Back to reader",exact:true}).tap();
        await panel.waitFor({state:"hidden"});
        await page.waitForFunction(()=>!document.querySelector("[data-studio-sheet-active]"));
        assert.equal(new URL(page.url()).pathname,chapterPath(2));
        await verse.tap();
        await panel.getByText(body,{exact:true}).waitFor();
      }
      assert.equal(await panel.getByText(body,{exact:true}).count(),1);
      const card=panel.locator("[data-commentary-order-item]").filter({hasText:body});
      await card.getByRole("button",{name:"Editor options",exact:true}).click();
      await card.getByRole("button",{name:"Edit commentary",exact:true}).click();
      await card.getByRole("textbox",{name:"Commentary",exact:true}).fill(body+" edited");
      await card.getByRole("button",{name:"Save commentary",exact:true}).click();
      await card.getByText(body+" edited",{exact:true}).waitFor();
      assert.equal((await position()).path,before.path);
      await card.getByRole("button",{name:"Editor options",exact:true}).click();
      page.once("dialog",dialog=>dialog.dismiss());
      await card.getByRole("button",{name:"Delete commentary",exact:true}).click();
      assert.equal(await card.count(),1);
      const deletion = card.getByRole("button",{name:"Delete commentary",exact:true});
      if (!(await deletion.isVisible())) await card.getByRole("button",{name:"Editor options",exact:true}).click();
      page.once("dialog",dialog=>dialog.accept());
      await card.getByRole("button",{name:"Delete commentary",exact:true}).click();
      await card.waitFor({state:"detached"});
      assert.equal((await position()).path,before.path);
      assert.equal(notes.some(note=>note.body===body+" edited"),false);
      console.log(width+"px starting at chapter "+start+": one save and edit/delete stayed on Genesis 2:2");
      await context.close();
    }
  } else {
  if (!replyOnly && !hoverOnly && !advancedOnly && !focusOnly && !passageLabelsOnly && !editorCleanupOnly) for (const [width, colorScheme] of [[320, "light"], [1280, "dark"]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, colorScheme });
    const page = await context.newPage();
    for (const path of ["/help/user-guide", "/read/genesis/1"]) {
      await page.goto(base + path);
      await page.locator("main a[href]:visible, main button:visible").first().waitFor();
      await testKeyboardSkip(page);
    }
    for (const path of ["/nothing-here-5am-fixture", "/people/no-public-profile-fixture"]) {
      await page.goto(base + path);
      const heading = page.getByRole("heading", { level: 1, name: "Page not found", exact: true });
      await heading.waitFor();
      assert.equal(await page.getByRole("main").getByRole("link", { name: "DrashX home", exact: true }).getAttribute("href"), "/");
      assert.equal(await page.getByRole("main").getByRole("link", { name: "Browse texts", exact: true }).getAttribute("href"), "/browse");
      await page.waitForFunction(() => /noindex/i.test(document.querySelector("meta[name=robots]")?.content ?? ""));
      await testKeyboardSkip(page);
    }
    await context.close();
  }
  if (!replyOnly && !hoverOnly && !advancedOnly) {
  const route = base + "/projects/" + project.slug + "/commentary/genesis/1";
  for (const [width, id] of [[390, editor], [1280, editor], [1280, viewer]]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, hasTouch: width < 768, reducedMotion: "reduce", colorScheme: width < 768 ? "light" : "dark" });
    await context.addCookies([{ name: "sb-127-auth-token", value: session(id), url: base }]);
    const page = await context.newPage();
    page.setDefaultTimeout(12000);
    const pageErrors=[];
    page.on("pageerror", error => pageErrors.push(error.message));
    await page.goto(route);
    await page.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true }).waitFor();
    if (!focusOnly && !passageLabelsOnly && !editorCleanupOnly) await testKeyboardSkip(page);
    else {
      // Wait for the reader client effect without waiting for long-lived realtime requests.
      await page.waitForFunction(() => {
        const workspace = document.querySelector("[data-reader-workspace]");
        if (!workspace) return false;
        document.dispatchEvent(new Event("pointerdown"));
        return workspace.getAttribute("data-verse-input") === "pointer";
      });
      await page.keyboard.press("Shift");
    }
    if (width < 768) await page.locator("dialog.studio-commentary-sheet [data-studio-sheet-heading]").waitFor({ state: "attached" });
    const verse = number => page.getByRole("button", { name: "Open commentary for Genesis 1:" + number, exact:true }).click();
    const visibleList = () => page.locator("[data-commentary-order-item]:visible").evaluateAll(items => items.map(item => Number(item.dataset.commentaryOrderItem)));
    if (id === viewer) {
      await verse(1);
      // The viewer's asynchronously opened panel must be visible before checking permission controls.
      await page.locator("[data-commentary-order-item]:visible").first().waitFor();
      assert.equal(await page.locator("[data-commentary-insert]:visible").count(), 0);
      assert.ok((await visibleList()).length > 0);
      assert.equal(await page.getByRole("button",{name: "Insert article reference",exact:true}).count(),0);
      if (editorCleanupOnly) {
        assert.equal(await page.getByText("Writing goal", {exact:true}).count(), 0);
        await page.goto(route + "/introductions/new?scope=chapter");
        await page.getByRole("heading", {name:"Page not found",exact:true}).waitFor();
        assert.equal(await page.getByText("Writing goal", {exact:true}).count(), 0);
        await context.close();
        continue;
      }
      if (passageLabelsOnly) {
        assert.equal(await page.getByRole("button", { name:/^Edit translation for/ }).count(), 0);
        await context.close();
        continue;
      }
      await page.getByRole("link",{name:"Creation overview",exact:true}).click();
      await page.getByRole("heading",{name:"Creation overview",exact:true}).waitFor();
      const response = await page.goto(base+"/projects/reader-fixture/articles/82");
      assert.equal(response?.status(),404);
      assert.match(response?.headers()["cache-control"]??"",/private.*no-store/);
      await page.getByText("This page could not be found.",{exact:true}).waitFor();
      assert.equal(await page.getByText("Creation outside the project",{exact:true}).count(),0);
      assert.deepEqual(pageErrors,[]);
      console.log("Viewer reads a known same-project article but cannot access a foreign article ID.");
      await context.close();
      continue;
    }
    const editorPane = page.getByRole("region", { name: "Add commentary editor" });
    const scope = width < 768 ? page.getByRole("dialog", { name: "Commentary" }) : page.getByRole("complementary", { name: "Commentary panel" });
    const save = () => editorPane.getByRole("button", { name: "Save commentary" }).click();
    async function compose(button, body, target = "Genesis 1:1") {
      const box = await button.boundingBox();
      assert.ok(box.width >= 44 && box.height >= 44);
      if (width >= 768) { await button.focus(); await button.press("Enter"); }
      else await button.tap();
      await editorPane.waitFor();
      assert.equal(await editorPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), target);
      const panel = await editorPane.boundingBox(), shell = await scope.boundingBox();
      assert.ok(panel.width >= shell.width - 2 && panel.height >= shell.height - 2);
      assert.equal(await editorPane.getByRole("button", { name: "Restore editor size" }).count(), 0);
      assert.equal(await editorPane.getByRole("group", { name: "Formatting controls" }).count(), 1);
      const obscured = await scope.evaluate(s => Array.from(s.querySelectorAll("[data-commentary-order-item] button")).map(button => Boolean(button.closest("[inert]"))));
      assert.ok(obscured.length === 0 || obscured.every(Boolean));
      if (width >= 768) assert(!await page.getByRole("region", {name:"Scripture reader"}).evaluate(el=>Boolean(el.closest("[inert]"))));
      await editorPane.getByRole("textbox", { name: "Commentary", exact:true }).fill(body);
    }
    async function saved(expected, reference = false) {
      await editorPane.waitFor({ state: "hidden" });
      const latest = inserts.at(-1);
      assert.deepEqual([latest.p_previous, latest.p_next], expected);
      if (reference) {
        assert.match(latest.p_body, /Creation overview/);
        assert.match(JSON.stringify(latest.p_document), /"articleReference"/);
        await page.getByRole("link", { name: "Creation overview", exact: true }).waitFor();
      } else await page.getByText(latest.p_body, { exact:true }).waitFor();
    }
    async function insertArticle() {
      await editorPane.getByRole("button", { name: "Insert article reference" }).click();
      const combobox = editorPane.getByRole("combobox", { name: "Find an article in this project" });
      await combobox.fill("Creation");
      const list = editorPane.getByRole("listbox", { name: "Matching articles" });
      const match = list.getByRole("option", { name: /Creation overview/ });
      await match.waitFor();
      assert.equal(await list.getByRole("option").count(), 1);
      if (width < 768) await match.tap();
      else await combobox.press("Enter");
      await combobox.waitFor({ state: "hidden" });
      await editorPane.getByRole("textbox", { name: "Commentary", exact: true }).getByText("Creation overview").waitFor();
    }
    // Two chapter-one verses in a continuous reader must have different names.
    // Continuous navigation now warms the next chapter as the reader approaches its end.
    await page.locator('[data-reader-chapter][data-chapter="1"] [data-reading-verse="31"]').scrollIntoViewIfNeeded();
    await page.locator('[data-reader-chapter][data-chapter="2"]').waitFor({state:"attached"});
    for (const chapter of [1, 2]) {
      for (const action of ["Open commentary for", "Edit translation for"]) {
        const button = page.getByRole("button", { name:`${action} Genesis ${chapter}:1`, exact:true });
        await button.waitFor();
        assert.equal(await button.count(), 1);
      }
    }
    await page.goto(route);
    if (width < 768) await page.locator("dialog.studio-commentary-sheet [data-studio-sheet-heading]").waitFor({state:"attached"});
    const firstVerse = page.getByRole("button", { name:"Open commentary for Genesis 1:1", exact:true });
    if (width < 768) await firstVerse.tap(); else { await firstVerse.focus(); await firstVerse.press("Enter"); }
    const originalCard = scope.locator("#commentary-101");
    if (width >= 768) await originalCard.hover(); // Desktop actions intentionally reveal on hover/focus.
    await originalCard.getByRole("button", { name:"Commentary options", exact:true }).click();
    await page.getByRole("dialog", { name:"Commentary actions", exact:true }).getByRole("button", { name:"Edit commentary", exact:true }).click();
    const editPane = scope.getByRole("region", { name:"Edit commentary editor", exact:true });
    assert.equal(await editPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), "Genesis 1:1");
    if (editorCleanupOnly) {
      const body = editPane.getByRole("textbox", {name:"Commentary",exact:true});
      await body.locator("strong").getByText("Observation",{exact:true}).waitFor();
      await body.getByText("Compare the original wording.",{exact:true}).waitFor();
      assert.match(await body.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/May appear in selected book exports.*Saving does not publish it online/);
      const reading=editPane.locator("[data-writing-word-count]");
      try{ await reading.and(page.getByText("5 words",{exact:true})).waitFor({timeout:3000}); }
      catch{ console.log("count rendered for saved draft: "+await reading.textContent()); throw Error("Saved note count did not initialize"); }
    }
    await editPane.getByRole("button", { name:"Cancel", exact:true }).click();
    await editPane.waitFor({state:"hidden"});
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Commentary options");
    if (passageLabelsOnly) {
      await scope.getByRole("button", { name:"Add commentary before the first note", exact:true }).click();
      await editorPane.waitFor();
      assert.equal(await editorPane.evaluate(el => document.getElementById(el.getAttribute("aria-describedby"))?.innerText), "Genesis 1:1");
      await editorPane.getByRole("button", {name:"Cancel",exact:true}).click();
      await editorPane.waitFor({state:"hidden"});
      assert.equal(inserts.length,0);
      assert.deepEqual(pageErrors,[]);
      console.log(width + "px: distinct chapter references; add/edit targets and focus verified");
      await context.close();
      continue;
    }
    if (width < 768) await page.getByRole("button", {name:"Back to reader", exact:true}).click();
    const pendingDraftKey = "drashx:commentary-draft:v1:" + editor + ":9:3:new";
    async function reloadDraft() {
      await page.reload();
      if (width < 768) await page.locator("dialog.studio-commentary-sheet [data-studio-sheet-heading]").waitFor({state:"attached"});
      await verse(3);
      const first = page.getByRole("button", {name:"Add commentary",exact:true});
      if (width < 768) await first.tap(); else await first.click();
      await editorPane.waitFor();
    }
    await verse(3);
    await compose(page.getByRole("button",{name:"Add commentary",exact:true}),"Unsaved אור · λόγος","Genesis 1:3");
    if (editorCleanupOnly) {
      const count = editorPane.locator("[data-writing-word-count]");
      const legacyGoalKey = "drashx:writing-goal:v1:" + editor + ":9:commentary";
      await page.evaluate(key=>window.localStorage.setItem(key,"3"),legacyGoalKey);
      const expectSimplified = async location => {
        assert.equal(await location.getByText("Writing goal",{exact:true}).count(),0);
        assert.equal(await location.getByText("Use a template",{exact:true}).count(),0);
      };
      const findCount = expected => count.and(page.getByText(expected,{exact:true})).waitFor();
      await findCount("3 words");
      await expectSimplified(editorPane);
      assert.equal(inserts.some(row=>row.p_verse===3),false);
      await editorPane.getByRole("textbox",{name:"Title",exact:true}).fill("Draft title");
      await findCount("3 words");
      await page.waitForFunction(key=>window.sessionStorage.getItem(key)?.includes("Draft title"),pendingDraftKey);
      await reloadDraft();
      await editorPane.getByRole("button",{name:"Recover draft",exact:true}).click();
      await findCount("3 words");
      assert.equal(await editorPane.getByRole("textbox",{name:"Title",exact:true}).inputValue(),"Draft title");
      await expectSimplified(editorPane);
      assert.equal(await page.evaluate(key=>window.localStorage.getItem(key),legacyGoalKey),"3");

      const separate = await context.newPage();
      await separate.goto(route+"/introductions/new?scope=chapter",{timeout:90000,waitUntil:"domcontentloaded"});
      const article = separate.getByRole("textbox",{name:"Article text",exact:true});
      await article.fill("Another אור λόγος");
      assert.match(await article.evaluate(el=>document.getElementById(el.getAttribute("aria-describedby"))?.textContent??""),/May appear in selected book exports.*Saving does not publish it online/);
      await separate.getByText("3 words",{exact:true}).waitFor();
      await expectSimplified(separate);
      assert.equal(await separate.evaluate(()=>document.documentElement.scrollWidth > innerWidth),false);
      await separate.close();
      assert.deepEqual(pageErrors,[]);
      console.log(width+"px: commentary and article counts, saved formatting, draft recovery, and no goal or template controls");
      await context.close();
      continue;
    }    await editorPane.getByRole("textbox",{name:"Title",exact:true}).fill("Draft title");
    await page.waitForFunction(key=>window.sessionStorage.getItem(key)?.includes("Draft title"),pendingDraftKey);
    await reloadDraft();
    const recover = editorPane.getByRole("button",{name:"Recover draft",exact:true});
    await recover.waitFor();
    const recoveryBox = await recover.boundingBox();
    assert.ok(recoveryBox && recoveryBox.height>=44);
    assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(),"");
    await recover.click();
    await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).getByText("Unsaved אור · λόγος",{exact:true}).waitFor();
    assert.equal(await editorPane.getByRole("textbox",{name:"Title",exact:true}).inputValue(),"Draft title");
    await editorPane.getByRole("button",{name:"Cancel",exact:true}).click();
    await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
    await editorPane.waitFor({state:"hidden"});
    assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),pendingDraftKey),null);
    if (width < 768) await page.getByRole("button",{name:"Back to reader",exact:true}).click();
    await verse(1);
    const note = scope.locator("#commentary-101");
    const hiddenNote = scope.locator("#commentary-102");
    if(width>=768)await note.hover(); // Existing desktop controls reveal on hover or focus.
    await note.getByRole("button", { name: "Commentary options" }).click();
    await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", { name: "Edit commentary", exact: true }).click();
    const content = note.getByRole("textbox", { name: "Commentary", exact: true });
    const draft = "Still writing • בראשית • λόγος";
    await content.fill(draft);
    const expand = note.getByRole("button", { name: "Expand commentary editor" });
    if (width < 768) await expand.tap();
    else await expand.press("Enter");
    const focusPane = scope.getByRole("region", { name: "Expanded commentary editor" });
    await focusPane.waitFor();
    assert.equal(await focusPane.getByRole("textbox", { name: "Commentary", exact: true }).textContent(), draft);
    assert.equal(await hiddenNote.evaluate(el => Boolean(el.closest("[inert]"))), true);
    const hiddenControl = hiddenNote.locator('button[aria-label="Commentary options"]');
    assert.equal(await hiddenControl.evaluate(el => {
      el.focus();
      return el === document.activeElement;
    }), false);
    if (width >= 768) {
      const scripture = page.getByRole("region", { name: "Scripture reader" });
      assert.equal(await scripture.evaluate(el => Boolean(el.closest("[inert]"))), false);
      await scripture.getByRole("button", { name: "Open commentary for Genesis 1:1", exact: true }).focus();
      assert.equal(await scripture.evaluate(el => el.contains(document.activeElement)), true);
    }
    // A newly inserted adjacent control should also stay out of the focus order.
    await hiddenNote.evaluate(el => {
      const action = document.createElement("button");
      action.dataset.fixtureLateAction = "";
      action.textContent = "Fixture late action";
      el.closest("[data-commentary-order-item]").after(action);
    });
    const lateAction = scope.locator("[data-fixture-late-action]");
    await page.waitForFunction(() => Array.from(document.querySelectorAll("[data-fixture-late-action]")).some(el => el.inert));
    assert.equal(await lateAction.evaluate(el => el.inert), true);
    const restore = focusPane.getByRole("button", { name: "Restore editor size" });
    if (width < 768) await restore.tap();
    else await restore.press("Escape");
    await focusPane.waitFor({ state: "hidden" });
    assert.equal(await content.textContent(), draft);
    assert.equal(await hiddenNote.evaluate(el => Boolean(el.closest("[inert]"))), false);
    assert.equal(await hiddenControl.evaluate(el => {
      el.focus({ preventScroll: true });
      return el === document.activeElement;
    }), true);
    assert.equal(await lateAction.evaluate(el => el.inert), false);
    await lateAction.evaluate(el => el.remove());
    const previousSaveCount = inserts.length;
    await note.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
    assert.equal(inserts.length, previousSaveCount);
    const insertionRow = page.locator("[data-commentary-gap]:visible").nth(1);
    const row = await insertionRow.boundingBox();
    const target = await insertionRow.getByRole("button").boundingBox();
    // #721 intentionally gives the touch row the full target height; the
    // compact overlapping gap is desktop-only. Preserve both size contracts.
    const touchLayout=await page.evaluate(()=>innerWidth<768);
    assert.ok(row && (touchLayout?row.height>=44&&row.height<=45:row.height<=26) && target && target.width >= 44 && target.height >= 44,
      `Responsive spacing should retain a 44 px target (${JSON.stringify({row,target})})`);
    // The add control can be far below the first screen on a busy verse.
    // On open, its full-panel editor must cover the current viewport, not scroll away above it.
    await scope.getByRole("button", { name: "View more", exact: true }).first().click();
    await scope.getByRole("button", { name: "View more", exact: true }).first().click();
    const scrolledInsert = scope.getByRole("button", { name: "Add commentary after the last note" });
    await scrolledInsert.scrollIntoViewIfNeeded();
    if (width >= 768) await scrolledInsert.focus();
    const before = await scope.evaluate(el => el.scrollTop);
    assert.ok(before > 100, `Long fixture must scroll before insertion (got ${before})`);
    const priorInserts = inserts.length;
    if (width < 768) await scrolledInsert.tap();
    else await scrolledInsert.press("Enter");
    await editorPane.waitFor();
    const visibleEditor = await editorPane.evaluate(el => {
      const panel = el.closest(".studio-commentary-surface");
      const bounds = panel.getBoundingClientRect();
      const top = Math.max(bounds.top + 12, 12);
      const hit = document.elementFromPoint(bounds.left + bounds.width / 2, top);
      return { scrollTop: panel.scrollTop, editorAtTop: el.contains(hit) };
    });
    assert.deepEqual(visibleEditor, { scrollTop: 0, editorAtTop: true }, "Editor must replace the scrolled list visibly");
    const commentaryText = editorPane.getByRole("textbox", { name: "Commentary", exact: true });
    await commentaryText.fill("Long editor text. ".repeat(300));
    const canScroll = await editorPane.evaluate(el => {
      const end = el.scrollHeight - el.clientHeight;
      el.scrollTop = end;
      const down = el.scrollTop;
      el.scrollTop = 0;
      return end > 0 && down > 0 && el.scrollTop === 0;
    });
    assert.ok(canScroll, "The editor must scroll independently in both directions");
    await editorPane.getByRole("button", { name: "Cancel", exact: true }).click();
    await page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true}).getByRole("button",{name:"Discard draft",exact:true}).click();
    await editorPane.waitFor({ state: "hidden" });
    await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Add commentary after the last note");
    assert.ok(Math.abs(await scope.evaluate(el => el.scrollTop) - before) <= 2);
    assert.equal(inserts.length, priorInserts);
    if (width < 768) {
      await page.getByRole("button", { name: "Back to reader", exact: true }).tap();
      const trigger = page.getByRole("button", { name: "Open commentary for Genesis 1:2", exact:true });
      await trigger.scrollIntoViewIfNeeded();
      await trigger.tap();
    }
    const sheetPassage = await page.evaluate(() => ({ pathname: location.pathname, y: scrollY }));
    if (width < 768) await page.evaluate(() => {
      const original = Element.prototype.scrollIntoView;
      window.fixtureAncestorScroll = 0;
      Element.prototype.scrollIntoView = function (...args) {
        if (this.matches("article[id^='commentary-']") && this.closest("dialog.studio-commentary-sheet")) window.fixtureAncestorScroll++;
        return original.apply(this, args);
      };
    });
    if (width < 768) {
      await compose(page.getByRole("button", { name: "Add commentary", exact:true }), "My first note","Genesis 1:2");
      await insertArticle();
      await save();
      await saved([null, null], true);
      assert.equal(inserts.length, priorInserts + 1);
      assert.equal(await page.evaluate(() => window.fixtureAncestorScroll), 0, "A saved note must scroll only its own pane");
      assert.deepEqual(await page.evaluate(() => ({ pathname: location.pathname, y: scrollY })), sheetPassage);
      const inVerse = notes.find(note => note.verse_id === 2);
      assert.deepEqual(await visibleList(), [inVerse.id]);
      await compose(page.getByRole("button", { name: "Add commentary after the last note" }), "Cancel note","Genesis 1:2");
      await editorPane.getByRole("button", { name: "Cancel" }).click();
      const confirm=page.getByRole("dialog",{name:"Discard unsaved commentary changes?",exact:true});
      await confirm.getByRole("button",{name:"Cancel",exact:true}).click();
      assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(), "Cancel note");
      await editorPane.getByRole("button", { name: "Cancel" }).click();
      await confirm.getByRole("button",{name:"Discard draft",exact:true}).click();
      await editorPane.waitFor({state:"hidden"});
      await page.getByRole("button", { name: "Back to reader", exact: true }).tap();
      await scope.waitFor({state:"hidden"});
      await page.waitForFunction(() => !document.querySelector("[data-studio-sheet-active]"));
      assert.deepEqual(await page.evaluate(() => ({ pathname: location.pathname, y: scrollY })), sheetPassage);
      await page.getByRole("button", { name: "Open commentary for Genesis 1:2", exact:true }).tap();
      await scope.waitFor();
      assert.deepEqual(await visibleList(), [inVerse.id]);
      const card = scope.locator("#commentary-" + inVerse.id);
      const options = card.getByRole("button", {name:"Commentary options"});
      await options.tap();
      const actions = page.getByRole("dialog", {name:"Commentary actions",exact:true});
      const edit = actions.getByRole("button", {name:"Edit commentary",exact:true});
      await edit.evaluate(button => button.addEventListener("pointerdown", () => {
        // A focus transition before click must not unmount the selected action.
        document.body.dispatchEvent(new FocusEvent("focusin", {bubbles:true}));
      }, {capture:true,once:true}));
      await edit.tap();
      const edited = "Updated by the mobile edit control.";
      await card.getByRole("textbox", {name:"Commentary",exact:true}).fill(edited);
      await card.getByRole("button", {name:"Save commentary"}).tap();
      await card.getByRole("textbox", {name:"Commentary",exact:true}).waitFor({state:"hidden"});
      await card.getByText(edited,{exact:true}).waitFor();
      assert.equal(inVerse.body, edited);
      await options.tap();
      await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", {name:"Delete commentary",exact:true}).tap();
      const confirmDelete = page.getByRole("dialog", {name:"Delete commentary?",exact:true});
      await confirmDelete.getByRole("button", {name:"Cancel",exact:true}).tap();
      assert.ok(notes.some(note => note.id === inVerse.id));
      await options.tap();
      await page.getByRole("dialog", {name:"Commentary actions",exact:true}).getByRole("button", {name:"Delete commentary",exact:true}).tap();
      await confirmDelete.getByRole("button", {name:"Delete commentary",exact:true}).tap();
      await card.waitFor({state:"detached"});
      assert.ok(!notes.some(note => note.id === inVerse.id));
      await scope.getByRole("button", {name:"Add commentary",exact:true}).waitFor();
      await scope.getByRole("button", {name:"Back to reader",exact:true}).tap();
      await scope.waitFor({state:"hidden"});
    } else {
      assert.deepEqual(await visibleList(), [101, 102]);
      await compose(page.getByRole("button", { name: "Add commentary before the first note" }), "At the top");
      await save(); await saved([null, 101]);
      await compose(page.getByRole("button", { name: "Add commentary between notes 2 and 3" }), "In the middle");
      await insertArticle();
      const footnoteButton = editorPane.getByRole("button", { name: "Add footnote", exact: true });
      const footnoteDialog = page.getByRole("dialog", { name: "Add footnote", exact: true });
      await footnoteButton.click();
      await footnoteDialog.getByRole("textbox", { name: "Footnote text" }).press("Escape");
      await footnoteDialog.waitFor({ state: "hidden" });
      assert.ok(await editorPane.isVisible(), "Escape closes the footnote dialog, not the composer");
      await footnoteButton.click();
      await footnoteDialog.getByRole("textbox", { name: "Footnote text" }).fill("A retained footnote");
      await footnoteDialog.getByRole("button", { name: "Save footnote" }).click();
      await save(); await saved([101, 102], true);
      assert.match(JSON.stringify(inserts.at(-1).p_notes), /A retained footnote/);
      const primaryAdd = scope.getByRole("button", { name: "Add commentary", exact: true });
      assert.ok(await primaryAdd.isVisible(), "A populated verse still exposes its primary Add action");
      await compose(primaryAdd, "At the bottom");
      const title = editorPane.getByRole("textbox", { name: "Title", exact: true });
      const toolbar = editorPane.getByRole("group", { name: "Formatting controls" });
      const titleBox = await title.boundingBox();
      const toolbarBox = await toolbar.boundingBox();
      assert.ok(titleBox && toolbarBox && titleBox.y < toolbarBox.y, "Title precedes the body toolbar");
      await title.fill("כותרת");
      assert.equal(await title.evaluate(el => getComputedStyle(el).direction), "rtl");
      await title.clear();
      rejectNext = true;
      await save();
      const newPosition = editorPane.getByRole("combobox",{name:"Choose a new position"});
      await newPosition.waitFor();
      assert.equal(await editorPane.getByRole("textbox",{name:"Commentary",exact:true}).textContent(), "At the bottom");
      assert.ok(await editorPane.getByRole("button",{name:"Save commentary"}).isDisabled());
      const currentKey = "drashx:commentary-draft:v1:"+editor+":9:1:new";
      assert.match(await page.evaluate(key=>sessionStorage.getItem(key),currentKey),/At the bottom/);
      await selectMenuValue(newPosition,"102-end");
      await save(); await saved([102, null]);
      assert.equal(await page.evaluate(key=>sessionStorage.getItem(key),currentKey),null);
      const savedOrder = notes.filter(note => note.verse_id === 1).map(note => note.id);
      await page.reload();
      await verse(1);
      assert.deepEqual(await visibleList(), savedOrder);
      const link = page.getByRole("link", { name:"Creation overview", exact: true });
      assert.equal(await link.getAttribute("href"), "/projects/reader-fixture/articles/81");
      await link.click();
      await page.getByRole("heading", { name:"Creation overview", exact: true }).waitFor();
    }
    assert.deepEqual(pageErrors,[]);
    console.log(width + "px: full-pane editor, insertion targets, save and draft handling verified");
    await context.close();
  }
  }
  }
} finally { await browser?.close(); next.kill(); fixture.closeAllConnections(); fixture.close(); }
