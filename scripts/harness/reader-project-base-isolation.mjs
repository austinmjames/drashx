// GH #751: real React component with controlled asynchronous server responses.
// No network or database writes. The full project-base browser suite verifies real routes.
import assert from "node:assert/strict";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {build} from "esbuild";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
const root=resolve(import.meta.dirname,"../.."),out=mkdtempSync(join(tmpdir(),"drashx-base-isolation-"));
const mocks={
 "next/navigation":'export const useRouter=()=>({refresh:()=>window.__baseFixture.refreshes++});',
 "./reader-project-base-actions":'export const getReaderProjectBase=p=>new Promise((resolve,reject)=>window.__baseFixture.reads.push({p,resolve,reject}));export const chooseReaderProjectBase=(p,e)=>new Promise((resolve,reject)=>window.__baseFixture.saves.push({p,e,resolve,reject}));'
};
let browser;
try{
 await build({stdin:{contents:`
 import React,{useState} from "react";import {createRoot} from "react-dom/client";
 import {ReaderProjectBaseSelector} from "./app/components/reader-project-base";
 window.__baseFixture={reads:[],saves:[],refreshes:0};
 function App(){const [project,setProject]=useState("A");return <main>
 {["A","B","C","D","E"].map(p=><button key={p} onClick={()=>setProject(p)}>Project {p}</button>)}
 <ReaderProjectBaseSelector project={project}/></main>;}
 createRoot(document.getElementById("root")).render(<App/>);
 `,resolveDir:root,loader:"tsx"},bundle:true,outfile:join(out,"app.js"),jsx:"automatic",tsconfig:join(root,"tsconfig.json"),define:{"process.env.NODE_ENV":'"production"'},plugins:[{name:"controlled-actions",setup(b){b.onResolve({filter:/^(next\/navigation|\.\/reader-project-base-actions)$/},args=>({path:args.path,namespace:"mock-base"}));b.onLoad({filter:/.*/,namespace:"mock-base"},args=>({contents:mocks[args.path],loader:"js"}));}}]});
 writeFileSync(join(out,"index.html"),'<!doctype html><html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><body><div id="root"></div><script src="app.js"></script>');
 browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await bundled.executablePath(),args:bundled.args});
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:800},hasTouch:width<768});page.setDefaultTimeout(7000);
  const errors=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(pathToFileURL(join(out,"index.html")).href);
  const selector=page.locator("button[data-select-menu][aria-label=\"Base translation\"]");
  const waitRead=p=>page.waitForFunction(p=>window.__baseFixture.reads.some(x=>x.p===p),p);
  const resolveRead=(p,edition)=>page.evaluate(({p,edition})=>{const list=window.__baseFixture.reads;const [r]=list.splice(list.findIndex(x=>x.p===p),1);r.resolve(edition===null?null:{edition,options:[{value:"standard",label:"Standard editions"},{value:"asv-1901",label:"ASV 1901"},{value:"dxt-2026",label:"DXT 2026"}]});},{p,edition});
  const waitSave=p=>page.waitForFunction(p=>window.__baseFixture.saves.some(x=>x.p===p),p);
  const resolveSave=(p,result)=>page.evaluate(({p,result})=>{const list=window.__baseFixture.saves;const [r]=list.splice(list.findIndex(x=>x.p===p),1);r.resolve(result);},{p,result});
  const click=async l=>width<768?l.tap():l.click();
  const switchTo=async p=>{await click(page.getByRole("button",{name:"Project "+p,exact:true}));await waitRead(p);assert.equal(await selector.count(),0,"Previous project selector must not be visible while loading "+p);};
  const choose=async label=>{await click(selector);await click(page.getByRole("listbox",{name:"Base translation",exact:true}).getByRole("option",{name:label,exact:true}));};
  const value=()=>selector.innerText();
  await waitRead("A");await resolveRead("A","standard");await selector.waitFor();assert.match(await value(),/Standard editions/);
  await choose("ASV 1901");await waitSave("A");assert(await page.getByText("Saving translation…",{exact:true}).isVisible());
  await switchTo("B");await resolveRead("B","dxt-2026");await selector.waitFor();assert.match(await value(),/DXT 2026/);
  await resolveSave("A","saved");await page.waitForTimeout(150);assert.match(await value(),/DXT 2026/);assert.equal(await page.evaluate(()=>window.__baseFixture.refreshes),0,"Old committed save cannot refresh new project");
  await choose("Standard editions");await waitSave("B");await resolveSave("B","saved");await page.waitForFunction(()=>window.__baseFixture.refreshes===1);await page.waitForFunction(()=>document.querySelector('button[data-select-menu][aria-label="Base translation"]')?.textContent.includes("Standard editions"));assert.match(await value(),/Standard editions/);
  await switchTo("C");await switchTo("D");await resolveRead("D","asv-1901");await selector.waitFor();await resolveRead("C","dxt-2026");await page.waitForTimeout(150);assert.match(await value(),/ASV 1901/);
  await choose("Standard editions");await waitSave("D");await resolveSave("D","error");await page.getByRole("alert").filter({hasText:"The base translation could not be changed. Your project is unchanged."}).waitFor();assert.match(await value(),/ASV 1901/);
  await switchTo("E");await resolveRead("E","standard");await selector.waitFor();assert.equal(await page.getByText(/could not be changed/).count(),0);await choose("ASV 1901");await waitSave("E");await resolveSave("E","locked");await page.waitForFunction(()=>window.__baseFixture.refreshes===2);await selector.waitFor({state:"detached"});assert.equal(await selector.count(),0,"A locked current project hides the selector");
  assert.deepEqual(errors,[]);await page.close();console.log("PASS isolated project base state, stale read/save and current error/lock",width);
 }
}finally{await browser?.close();rmSync(out,{recursive:true,force:true});}
