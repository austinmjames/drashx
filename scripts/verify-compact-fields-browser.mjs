// AUS-325/327: real shared UI components in an isolated browser harness. Exact server-action
// imports in the secondary fixture are deliberately stubbed; no network or hosted writes.
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
import {bundleHarness} from "./harness/bundle.mjs";
const actions={
 "@/app/actions/project-support":["saveProjectSupport"],
 "@/app/actions/project-announcement-discussion":["readAnnouncementComments","setAnnouncementLike","writeAnnouncementComment"],
 "@/app/actions/community-intent":["beginCommunityIntent"],
 "@/app/actions/identity-card":["readIdentityCard","changeIdentityCard"],
 "./translation-family-actions":["linkTranslationFamily","renameTranslationFamily"],
};
const stubs={name:"secondary-control-test-only",setup(build){
 build.onResolve({filter:/^(?:@\/app\/actions\/.*|\.\/translation-family-actions|next\/navigation)$/},a=>actions[a.path]||a.path==="next/navigation"?{path:a.path,namespace:"secondary-test"}:null);
 build.onLoad({filter:/.*/,namespace:"secondary-test"},a=>({contents:a.path==="next/navigation"?
  'export function useRouter(){return {refresh(){},push(){},replace(){}}};export function useSearchParams(){return new URLSearchParams()};export function usePathname(){return "/";}':
  actions[a.path].map(name=>`export async function ${name}(){throw Error("No server-action writes are allowed in this fixture")}`).join("\n"),loader:"js"}));
}};
const fields=await bundleHarness("scripts/harness/fields-entry.tsx"),secondary=await bundleHarness("scripts/harness/secondary-controls-entry.tsx",{plugins:[stubs]});
const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args});
try{
 for(const [width,theme] of [[320,"light"],[390,"dark"],[768,"sepia"],[1280,"light"]]){
  const c=await b.newContext({viewport:{width,height:850},colorScheme:theme==="dark"?"dark":"light",hasTouch:width<768,isMobile:width<768});
  await c.route("**/*",r=>r.request().url().startsWith("file:")?r.continue():r.abort());
  const p=await c.newPage();const faults=[];p.on("pageerror",e=>faults.push(e.message));p.setDefaultTimeout(12000);
  async function themePage(){await p.evaluate(theme=>{document.documentElement.classList.toggle("dark",theme==="dark");document.documentElement.dataset.theme=theme;},theme);}
  await p.goto(fields);await themePage();
  for(const dir of ["ltr","rtl"]){
   const section=p.locator(`[data-fields="${dir}"]`);
   await section.waitFor();
   const inputs=section.locator("input[aria-invalid=true],textarea[aria-invalid=true]");
   assert(await inputs.count()>=3,"invalid controls present");
   for(const input of await inputs.all()){
     const box=await input.boundingBox();assert(box&&box.height>=44);
     const id=await input.getAttribute("aria-describedby");assert(id);
     assert.equal(await p.locator("[id]").evaluateAll((nodes,id)=>nodes.filter(n=>n.id===id&&n.getAttribute("role")==="alert").length,id),1);
     assert(await input.evaluate(el=>{const swatch=document.createElement("span");swatch.style.color="var(--status-error)";el.parentElement.append(swatch);const color=getComputedStyle(swatch).color;swatch.remove();return color===getComputedStyle(el).borderTopColor;}),"invalid border uses the semantic error token");
   }
   const year=section.getByLabel("Edition year",{exact:true});await year.fill("2026");assert.equal(await year.getAttribute("aria-invalid"),null);
   await year.fill("0");assert.equal(await year.getAttribute("aria-invalid"),"true");
  }
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(faults,[]);
  await p.goto(secondary);await themePage();
  const name=p.getByRole("button",{name:"Edit full name",exact:true});await name.waitFor();let box=await name.boundingBox();assert(box&&box.width>=44&&box.height>=44);
  await name.focus();assert(await name.evaluate(el=>el===document.activeElement));await name.press("Enter");
  const full=p.getByLabel("Full name",{exact:true});await full.waitFor();await full.fill("Another local name");await full.press("Escape");await name.waitFor();
  const about=p.getByRole("button",{name:"Edit about",exact:false});if(await about.count()){await about.first().click();await p.keyboard.press("Escape");}
  const support=p.getByRole("button",{name:"Edit project support link"});await support.click();await p.getByLabel("Support URL").fill("https://example.org");await p.getByRole("button",{name:"Cancel",exact:true}).last().click();await support.waitFor();
  assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(faults,[]);
  console.log(width,theme,"shared field aria linkage/RTL and compact edit/cancel controls PASS");await c.close();
 }
}finally{await b.close();}
