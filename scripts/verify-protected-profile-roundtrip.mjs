// Hosted staging-only synthetic QA. No production access, no real account.
// Before invoking, independently verify exact deployment's Vercel project and
// staging database with the connector. Credentials/link are environment-only.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {selectMenuValue,readMenuValue} from "./select-menu-test-helper.mjs";
let initialUrl;try{initialUrl=new URL(process.env.DRASHX_QA_STAGE_URL??"https://invalid.invalid");}catch{throw Error("Invalid staging URL");}
if(initialUrl.protocol!=="https:"||!/^drashx-staging-[a-z0-9-]+-austinmjames-projects\.vercel\.app$/.test(initialUrl.hostname)||process.env.DRASHX_QA_CONFIRMED_STAGE_PROJECT!=="prj_KSiHUjHeomHfKaAxdxObQJIfGPp4")throw Error("Require the exact independently verified protected staging deployment");
const email=process.env.DRASHX_QA_EMAIL,password=process.env.DRASHX_QA_PASSWORD;
if(!/^qa-[a-z0-9-]+@drashx-staging\.example\.invalid$/.test(email??"")||!password)throw Error("Synthetic staging account required");
const origin=initialUrl.origin;
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
const form=(page)=>page.locator("#profile-editor").filter({visible:true});
const open=async(page,title)=>{const panel=form(page).locator("details").filter({has:page.locator("summary").filter({hasText:title})});if(await panel.getAttribute("open")===null)await panel.locator("summary").click();};
const read=async page=>{await open(page,"More profile details");return {status:await page.getByLabel("Status update",{exact:true}).inputValue(),language:await readMenuValue(form(page).getByRole("combobox",{name:"Primary language",exact:true})),revision:await form(page).locator("input[name=profile_revision]").inputValue()};};
const set=async(page,{status,language})=>{await open(page,"More profile details");await page.getByLabel("Status update",{exact:true}).fill(status);await selectMenuValue(form(page).getByRole("combobox",{name:"Primary language",exact:true}),language);};
const save=async page=>{await page.getByRole("button",{name:"Save profile",exact:true}).click();await page.waitForURL(url=>url.origin===origin&&(url.pathname==="/profile/view"||url.pathname.startsWith("/people/")));};
const reopen=async page=>{await page.getByRole("link",{name:"Edit",exact:true}).filter({visible:true}).click();await page.waitForURL(url=>url.origin===origin&&url.pathname==="/profile");await form(page).waitFor();};
let step="initialize protected browser";
try{for(const width of [390,1280]){
 const ctx=await browser.newContext({viewport:{width,height:860},isMobile:width<768,hasTouch:width<768,serviceWorkers:"block"});await ctx.route("**/*",r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
 const page=await ctx.newPage();page.setDefaultTimeout(20000);let previous=null,changed=false;
 try{
  step=`${width} protected login`;await page.goto(initialUrl.href);await page.goto(origin+"/login");const formLogin=page.getByRole("main");await formLogin.getByLabel("Email",{exact:true}).fill(email);await formLogin.getByLabel("Password",{exact:true}).fill(password);await formLogin.getByRole("button",{name:/Log in|Sign in/i}).click();await page.waitForURL(url=>url.origin===origin&&url.pathname!=="/login");
  step=`${width} read existing synthetic profile`;await page.goto(origin+"/profile");await form(page).waitFor();previous=await read(page);assert(previous.revision.length>0&&previous.revision!=="new","existing synthetic profile revision expected");
  const stale=await ctx.newPage();await stale.goto(origin+"/profile");await form(stale).waitFor();
  step=`${width} preview and save`;const next={status:`Synthetic review profile QA ${width}`,language:previous.language==="en"?"es":"en"};await set(page,next);
  if(width<1024){await form(page).getByRole("button",{name:"Live preview",exact:true}).click();assert.deepEqual(await page.evaluate(()=>[location.pathname,location.hash]),["/profile",""]);const pending=await read(page);assert.equal(pending.status,next.status);assert.equal(pending.language,next.language);}
  changed=true;await save(page);step=`${width} reopen`;await reopen(page);let actual=await read(page);assert.equal(actual.status,next.status);assert.equal(actual.language,next.language);assert.notEqual(actual.revision,previous.revision);
  step=`${width} stale-form rejection`;await stale.getByLabel("Status update",{exact:true}).fill("Older tab");await stale.getByRole("button",{name:"Save profile",exact:true}).click();await stale.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();
  await page.reload();actual=await read(page);assert.equal(actual.status,next.status);assert.equal(actual.language,next.language);await stale.close();
  console.log(width,"protected staging profile save, preview, reopen and stale submission PASS");
 }finally{
  // Restore only the two deliberate synthetic changes, using a fresh revision.
  if(changed&&previous){step=`${width} restore synthetic values`;await page.goto(origin+"/profile");await form(page).waitFor();await set(page,previous);await save(page);await reopen(page);const restored=await read(page);assert.equal(restored.status,previous.status);assert.equal(restored.language,previous.language);}
  await ctx.close();
 }
}}catch{console.error(`Protected staging profile QA failed at ${step}; sensitive browser errors suppressed.`);process.exitCode=1;}finally{await browser.close();}
