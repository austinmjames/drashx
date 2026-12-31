// Opens every page at phone and desktop sizes and records what a person would trip over: sideways scrolling, controls
// smaller than 44 px on phones, unnamed controls, missing headings, contrast and page errors. Read-only. Local sites only.
// DRASHX_TEST_URL=http://127.0.0.1:3417 DRASHX_AUDIT_STORAGE=state.json DRASHX_AUDIT_PROJECT=slug node scripts/ux-audit-sweep.mjs
import {readFile,writeFile,mkdir} from "node:fs/promises";
import {chromium} from "playwright-core";
const base=process.env.DRASHX_TEST_URL||"http://127.0.0.1:3000";
const local=new URL(base);
if(local.protocol!=="http:"||!["127.0.0.1","localhost"].includes(local.hostname)||local.username||local.password||local.pathname!=="/"||local.search||local.hash)throw new Error("Local HTTP fixture only");
const storage=process.env.DRASHX_AUDIT_STORAGE,project=process.env.DRASHX_AUDIT_PROJECT,shots=process.env.DRASHX_SHOTS;
const guest="/ /login /register /register/check-email /auth/recovery /features /pricing /changelog /for/authors /for/readers /for/translators /guides /help/user-guide /help/import-guide /help/keyboard-shortcuts /help/data-deletion /legal/terms /legal/privacy /browse /browse/judaism /read /read/genesis/1 /read/matthew/1 /read/genesis/1/1 /read/sections /search/concordance /research/resources /research/maps /research/timeline /research/family-tree /research/people-places /research/panels /research/passages /research/topics /research/words /research/translations /research/hadith".split(" ");
const signed=storage?["/projects","/projects/new","/projects/import","/profile","/profile/view","/profile/credits","/profile/publications","/profile/shares","/settings","/account/notebooks","/account/details","/review","/review/project-updates","/messages","/messages/new","/research/saved-passages",...(project?["","/articles","/articles/import","/commentary/genesis/1","/export","/find-replace","/import","/link-share","/publication","/maps","/timelines","/tools","/tools/glossary","/tools/text-checks","/tools/templates","/tools/offline"].map(p=>`/projects/${project}${p}`):[])]:[];
const axe=await readFile(new URL("../node_modules/axe-core/axe.min.js",import.meta.url),"utf8").catch(()=>readFile("node_modules/axe-core/axe.min.js","utf8"));
const only=process.env.DRASHX_AUDIT_ROUTES?.split(","),widths=(process.env.DRASHX_AUDIT_WIDTHS||"320,390,768,1280").split(",").map(Number);
const cells=[...guest.map(p=>[p,false]),...signed.map(p=>[p,true])].filter(([p])=>!only||only.includes(p)).flatMap(([p,s])=>widths.map((w,i)=>({path:p,signedIn:s,width:w,theme:i%2?"dark":"light"})));
if(shots)await mkdir(shots,{recursive:true});
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH,args:["--no-sandbox"]}),out=[];
async function visit(cell){
 const c=await browser.newContext({viewport:{width:cell.width,height:850},hasTouch:cell.width<1024,colorScheme:cell.theme,storageState:cell.signedIn?storage:undefined,serviceWorkers:"block"}),page=await c.newPage(),errors=[];
 page.on("pageerror",e=>errors.push(e.message.slice(0,160)));await c.route("**/*",r=>new URL(r.request().url()).origin===local.origin&&["GET","HEAD"].includes(r.request().method())?r.continue():r.abort());
 try{
  const response=await page.goto(base+cell.path,{timeout:45000});await page.locator("main:visible h1, main:visible h2").first().waitFor({timeout:12000}).catch(()=>{});await page.waitForTimeout(500);
  await page.evaluate(axe);
  Object.assign(cell,{status:response.status(),landed:new URL(page.url()).pathname},await page.evaluate(async phone=>{
   const seen=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>1&&r.height>1&&s.visibility!=="hidden"&&!el.closest("[aria-hidden=true],[inert]");};
   const words=el=>(el.getAttribute("aria-label")||el.textContent||el.id||el.tagName).trim().replace(/\s+/g," ").slice(0,60);
   const hit=el=>{const box=(el.closest("label")??el).getBoundingClientRect();let {width:w,height:h}=box;for(const pseudo of ["::before","::after"]){const s=getComputedStyle(el,pseudo);if(s.content!=="none"&&s.position==="absolute"){w=Math.max(w,parseFloat(s.width)||0);h=Math.max(h,parseFloat(s.height)||0);}}return [w,h];};
   // Words of Scripture open their own card inside running text, which WCAG 2.5.8 exempts.
   const inline=el=>!!el.closest("[lang=he],[lang=grc],[lang=hbo]");
   const small=phone?[...document.querySelectorAll("button,a[href],input:not([type=hidden]),select,summary,[role=button],[role=tab],[role=switch]")].filter(el=>seen(el)&&!inline(el)&&!(el.tagName==="A"&&getComputedStyle(el).display==="inline")).flatMap(el=>{const [w,h]=hit(el);return w<43.5||h<43.5?[`${words(el)} ${Math.round(w)}x${Math.round(h)}`]:[];}):[];
   const wide=document.documentElement.scrollWidth-document.documentElement.clientWidth;
   const result=await window.axe.run(document,{runOnly:["wcag2a","wcag2aa","wcag21a","wcag21aa"],resultTypes:["violations"]});
   return {h1:[...document.querySelectorAll("h1")].filter(seen).length,overflow:wide,small,axe:result.violations.map(v=>({id:v.id,impact:v.impact,n:v.nodes.length,at:v.nodes[0].target.join(" ").slice(0,140),why:v.nodes[0].failureSummary?.slice(0,220)}))};
  },cell.width<1024));
  if(shots)await page.screenshot({path:`${shots}/${cell.path.replace(/\W+/g,"_")||"_"}-${cell.width}.png`});
 }catch(e){cell.failed=e.message.slice(0,200);}
 cell.errors=errors;out.push(cell);await c.close();
}
const queue=[...cells];await Promise.all(Array.from({length:Number(process.env.DRASHX_AUDIT_JOBS||3)},async()=>{for(let cell;(cell=queue.shift());)await visit(cell);}));
await browser.close();
if(process.env.DRASHX_AUDIT_OUT)await writeFile(process.env.DRASHX_AUDIT_OUT,JSON.stringify(out,null,1));
const moved=c=>c.landed!==undefined&&c.landed!==c.path;
if(out.some(c=>c.signedIn&&c.landed==="/login")){console.error("The stored sign-in has expired: signed-in pages went to the login page.");process.exit(1);}
const bad=out.filter(c=>c.failed||moved(c)||c.status>=400||c.h1!==1||c.overflow>0||c.small.length||c.axe.length||c.errors.length);
console.log(`${out.length} page views, ${bad.length} with something to look at`);
for(const c of bad)console.log(`${c.path} ${c.width} ${c.theme}: ${JSON.stringify({failed:c.failed,status:c.status===200?undefined:c.status,landed:c.landed===c.path?undefined:c.landed,h1:c.h1===1?undefined:c.h1,overflow:c.overflow||undefined,small:c.small?.length?c.small:undefined,axe:c.axe?.length?c.axe.map(a=>`${a.id}(${a.n}) ${a.at}`):undefined,errors:c.errors.length?c.errors:undefined})}`);
