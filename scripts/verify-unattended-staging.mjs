import {safeReason,transportCode} from "./staging-qa-reason.mjs";
import {renewingStagingAccess} from "./staging-qa-renewal.mjs";
import {verifyStagedProjectIcon,verifyStagedRegistrationAvatar} from "./staging-project-icon-qa.mjs";
import {verifyStagedProfileSave} from "./staging-profile-qa.mjs";
import {verifyStagedOneName,verifyStagedRegistrationLinks} from "./staging-one-name-qa.mjs";
import {verifyStagedPublicHeader} from "./staging-public-header-qa.mjs";
import {verifyStagedEditionMetadata} from "./staging-edition-metadata-qa.mjs";
import {verifyStagedFindReplace} from "./staging-find-replace-qa.mjs";
import {verifyStagedStartFrom} from "./staging-start-from-qa.mjs";
import {verifyStagedNotifications} from "./staging-notifications-qa.mjs";
import {verifyStagedStatus} from "./staging-status-qa.mjs";
import {verifyStagedRelease} from "./staging-release-qa.mjs";
import {verifyStagedDec29,verifyStagedJobPreview} from "./staging-dec29-qa.mjs";
import {verifyStagedDec29Rest,verifyStagedFootnotePdf} from "./staging-dec29-rest-qa.mjs";
import {verifySettledPhoneCommentary} from "./staging-qa-layout.mjs";
// Local or GitHub-hosted execution. No static bypass URL, no secrets printed.
// Vercel Trusted Sources validates short-lived OIDC tokens issued to this exact workflow.
import assert from "node:assert/strict";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {stagingQaTarget,matchingStagingQaIdentity,stagingQaAudience,validStagingQaClaims} from "../lib/staging-qa-identity.mjs";
const target=stagingQaTarget(process.env.DRASHX_QA_STAGE_URL??"");
if(!target)throw Error("Staging URL is missing or outside the dedicated protected project");
const expected=process.env.DRASHX_QA_EXPECTED_COMMIT||null;
if(expected&&!/^[a-f0-9]{40}$/.test(expected))throw Error("Expected SHA must be a full Git commit");
if(process.env.GITHUB_EVENT_NAME==="workflow_dispatch"&&!expected)throw Error("Manual dispatch requires exact deployment commit");
const email=process.env.DRASHX_QA_EMAIL,password=process.env.DRASHX_QA_PASSWORD;
if(email!=="qa-writer@drashx-staging.example.invalid"||!password)throw Error("Synthetic staging account secrets required");
const verifyNavAvatar=process.env.DRASHX_QA_NAV_AVATAR==="true",verifyNavHead=process.env.DRASHX_QA_NAV_HEAD==="true";
if(verifyNavHead&&!verifyNavAvatar)throw Error("Head-only navigation avatar QA requires the navigation avatar check");
if(verifyNavAvatar&&process.env.DRASHX_QA_PROJECT_ICON!=="true")throw Error("Navigation avatar QA requires the existing synthetic project icon/avatar save and restore check");
let step="OIDC authentication",browser;
// Checks that may fail without hiding the ones after them. The run still fails at the end.
const missed=[],miss=(width,name,error)=>{missed.push(name);console.error(`${width}: ${name} FAILED. Reason: ${safeReason(error)}`);};
const dec29=process.env.DRASHX_QA_DEC29==="true",dec29Rest=process.env.DRASHX_QA_DEC29_REST==="true",footnotePdf=process.env.DRASHX_QA_FOOTNOTE_PDF==="true";
// One needs project tools off, the other on, in its own disposable projects.
if(dec29&&dec29Rest)throw Error("Tick verify_dec29 or verify_dec29_rest, never both");
// It runs with project tools on, so it leaves the shared project and the writer's own profile alone and runs nothing else.
if(footnotePdf&&(dec29||dec29Rest))throw Error("verify_footnote_pdf runs on its own: untick the others");
if((dec29Rest||footnotePdf)&&["PROJECT_ICON","NAV_AVATAR","NAV_HEAD","FIND_REPLACE","EDITION_METADATA","START_FROM","RELEASE","STATUS","NOTIFICATIONS","PUBLIC_HEADER"].some(name=>process.env["DRASHX_QA_"+name]==="true"))throw Error(`${footnotePdf?"verify_footnote_pdf":"verify_dec29_rest"} runs on its own: untick the others`);
try{
 const issuer=new URL(process.env.ACTIONS_ID_TOKEN_REQUEST_URL??"https://invalid.invalid");
 if(issuer.protocol!=="https:"||!(issuer.hostname==="token.actions.githubusercontent.com"||issuer.hostname.endsWith(".actions.githubusercontent.com"))||issuer.username||issuer.password||!process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN)throw Error("Missing trusted GitHub OIDC environment");
 issuer.searchParams.set("audience",stagingQaAudience);
 // The token is short-lived and a run with optional checks can outlast it, so each width asks for its own.
 async function signedHeaders(){
 const issued=await fetch(issuer,{headers:{Authorization:`Bearer ${process.env.ACTIONS_ID_TOKEN_REQUEST_TOKEN}`,Accept:"application/json"},redirect:"error",signal:AbortSignal.timeout(8000)});
 if(!issued.ok)throw Error("OIDC token unavailable");
 const {value:token}=await issued.json();if(typeof token!=="string"||token.length>16000||!validStagingQaClaims(token))throw Error("OIDC token claims mismatch");
 const expiresAt=JSON.parse(Buffer.from(token.split(".")[1],"base64url")).exp*1000;
 console.log(`Staging access lasts ${Math.floor((expiresAt-Date.now())/1000)} s`);
 return {headers:{"x-vercel-trusted-oidc-idp-token":token},expiresAt};
 }
 const {headers:auth}=await signedHeaders();
 step="verify exact staging identity";
 const identityResponse=await fetch(new URL("/api/staging-qa/identity",target),{headers:auth,redirect:"error",cache:"no-store",signal:AbortSignal.timeout(10000)});
 if(!identityResponse.ok)throw Error("Staging identity not available");
 const identity=await identityResponse.json();if(!matchingStagingQaIdentity(identity,expected,target))throw Error("Wrong stage/deployed commit");
 console.log("Verified dedicated staging deployment commit:",identity.commit);
 const origin=target.origin;
 browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
 for(const width of [390,1280]){
  step=`${width} OIDC authentication`;const access=renewingStagingAccess(signedHeaders);await access();
  step=`${width} isolated browser`;
  const ctx=await browser.newContext({viewport:{width,height:850},isMobile:width<768,hasTouch:width<768,serviceWorkers:"block"});
  // Do not let Playwright replay the credential on an external redirect.
  await ctx.route("**/*",async route=>{
   if(new URL(route.request().url()).origin!==origin)return route.abort();
   try{
    const liveHeaders=await access();
    const response=await route.fetch({headers:{...route.request().headers(),...liveHeaders},maxRedirects:0,timeout:15000});
    await route.fulfill({response});
   }catch(error){
    // Browser transport exceptions can expose headers; say only what kind of request failed and how.
    const code=transportCode(error);
    if(code!=="unknown reason")console.log(`${width}: a ${route.request().resourceType()} request failed on its way to staging (${code})`);
    await route.abort().catch(()=>{});
   }
  });
  const page=await ctx.newPage();page.setDefaultTimeout(16000);const faults=[];page.on("pageerror",()=>faults.push("browser error"));
  const project="staging-reader-qa";
  let createdTitle=null;
  async function deleteOwnFixture(pane,stamp){
   const card=pane.locator("[data-commentary-card]").filter({has:page.getByText(stamp,{exact:true})});
   if(await card.count()!==1)throw Error("Synthetic note not uniquely identified");
   if(width>=768)await card.hover();
   await card.getByRole("button",{name:"Commentary options",exact:true}).click();
   await page.getByRole("dialog",{name:"Commentary actions"}).getByRole("button",{name:"Delete commentary",exact:true}).click();
   await page.getByRole("dialog",{name:"Delete commentary?"}).getByRole("button",{name:"Delete commentary",exact:true}).click();
   await card.waitFor({state:"detached"});
  }
  async function openNote(){const verse=page.getByRole("button",{name:/Open commentary for .*1:1/}).first();await verse.waitFor();await verse.click();const pane=width<768?page.getByRole("dialog",{name:"Commentary"}):page.getByRole("complementary",{name:"Commentary panel"});await pane.waitFor();return pane;}
  async function searchPassage(text){const search=page.getByRole("combobox",{name:"Search DrashX"});await search.fill(text);await search.press("Enter");await page.waitForURL(url=>url.origin===origin&&url.pathname===`/projects/${project}/commentary/matthew/1`);}
  async function options(){const trigger=page.locator('[data-reader-sticky-header][data-reader-active="true"]:visible').getByRole("button",{name:"Reader options",exact:true});await trigger.click();return page.getByRole("dialog",{name:"Reader options"});}
  const signIn=async()=>{step=`${width} authenticate synthetic writer`;await page.goto(origin+"/login");await page.getByLabel("Email",{exact:true}).fill(email);await page.getByLabel("Password",{exact:true}).fill(password);await page.getByRole("button",{name:"Log in",exact:true}).click();await page.waitForURL(url=>url.origin===origin&&url.pathname!=="/login");};
  try{
   if(footnotePdf){
    await signIn();step=`${width} long footnote PDF`;
    for(const [name,error] of await verifyStagedFootnotePdf(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`))miss(width,name,error);
    assert.deepEqual(faults,[]);console.log(`${width}: long footnote PDF finished, the standard writing checks were left out`);continue;
   }
   if(dec29Rest){
    await signIn();step=`${width} Rest of release #818`;
    for(const [name,error] of await verifyStagedDec29Rest(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`))miss(width,name,error);
    assert.deepEqual(faults,[]);console.log(`${width}: rest of release #818 finished, the standard writing checks were left out`);continue;
   }
   if(dec29){step=`${width} Job sample`;await verifyStagedJobPreview(page,origin,width).catch(error=>miss(width,"Job sample",error));}
   step=`${width} registration links`;await verifyStagedRegistrationLinks(page,origin,width);
   step=`${width} registration avatar, nothing submitted`;await verifyStagedRegistrationAvatar(page,origin,width);
   await signIn();
   step=`${width} project passage search`;await page.goto(origin+`/projects/${project}/commentary/genesis/1`);await searchPassage("Matthew 1");
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
   step=`${width} search type and reader options`;const input=page.getByRole("combobox",{name:"Search DrashX"});await input.focus();const types=page.getByRole("button",{name:/Search type:/});await types.click();const menu=page.getByRole("menu",{name:"Search type"});await menu.waitFor();assert(await menu.getByRole("menuitemradio",{name:"All",exact:true}).isVisible());await page.keyboard.press("Escape");await input.blur();
   const settings=await options();await settings.waitFor();assert(await settings.getByText("Languages",{exact:true}).isVisible());await page.keyboard.press("Escape");await settings.waitFor({state:"hidden"});
   step=`${width} open commentary`;let pane=await openNote();if(width<768){
    step=`${width} settled phone commentary geometry`;await verifySettledPhoneCommentary(page,pane,width);
    step=`${width} Back preserves project passage`;await pane.getByRole("button",{name:"Back to reader",exact:true}).click();await pane.waitFor({state:"hidden"});assert(page.url().includes(`/projects/${project}/commentary/matthew/1`));
    step=`${width} reopen commentary`;pane=await openNote();
   }
   step=`${width} synthetic author write/save`;const stamp=`QA smoke ${Date.now()} ${width}`;createdTitle=stamp;
   const add=pane.getByRole("button",{name:"Add commentary",exact:true}).first();await add.click();const editor=pane.locator("[data-dx-authoring-editor]");await editor.waitFor();const title=editor.getByLabel("Title",{exact:true});if(await title.count())await title.fill(stamp);else await pane.getByLabel("Title",{exact:true}).fill(stamp);const body=editor.getByRole("textbox",{name:"Commentary",exact:true});await body.fill(stamp);await editor.getByRole("button",{name:"Save commentary",exact:true}).click();let card=pane.locator("[data-commentary-card]").filter({hasText:stamp});await card.waitFor();
   if(width<768){await pane.getByRole("button",{name:"Back to reader",exact:true}).click();assert(page.url().includes(`/projects/${project}/commentary/matthew/1`));pane=await openNote();card=pane.locator("[data-commentary-card]").filter({hasText:stamp});await card.waitFor();}
   step=`${width} synthetic cleanup`;await deleteOwnFixture(pane,stamp);createdTitle=null;
   step=`${width} translator affordance without writing`;if(width<768)await pane.getByRole("button",{name:"Back to reader",exact:true}).click();
   // First long-press may be the new mobile affordance, or the previously visible pencil.
   const edit=page.getByRole("button",{name:/Edit translation for .*1:1/}).first();
   const verse=page.locator("[data-studio-verse-card]").first();
   if(width>=768){await verse.hover();await edit.click();}
   else if(await verse.locator("[data-translation-press-target]").count()){
    const translation=verse.locator("[data-translation-press-target]");
    await translation.scrollIntoViewIfNeeded();
    const bounds=await translation.boundingBox();assert(bounds);
    const session=await ctx.newCDPSession(page);
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x:bounds.x+Math.min(20,bounds.width/2),y:bounds.y+10}]});
    const actions=verse.getByRole("group",{name:"Translation actions"});await actions.waitFor();
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});await session.detach();
    await actions.getByRole("button",{name:"Edit",exact:true}).click();
   }else{await edit.click();}
   const translationEditor=verse.locator("[data-dx-authoring-editor]");
   // With named translations on, the same first edit asks for a name instead. Neither is saved: the edit is canceled below.
   const lock=page.getByRole("dialog",{name:/first edit locks this project|^Name this edited translation$/i});
   await translationEditor.or(lock).first().waitFor();
   if(await lock.isVisible())await lock.getByRole("button",{name:"Continue editing",exact:true}).click();
   await translationEditor.waitFor();await translationEditor.getByRole("button",{name:"Cancel",exact:true}).click();
   await translationEditor.waitFor({state:"detached"});
   if(process.env.DRASHX_QA_PROJECT_ICON==="true"){step=`${width} verify synthetic owner project icon and restore`;await verifyStagedProjectIcon(page,origin,width,{verifyNavAvatar,verifyNavHead});}
   if(process.env.DRASHX_QA_FIND_REPLACE==="true")await verifyStagedFindReplace(page,origin,width,process.env.GITHUB_RUN_ID,part=>{step=`${width} Find & Replace, ${part}`;});
   if(process.env.DRASHX_QA_EDITION_METADATA==="true")await verifyStagedEditionMetadata(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`,part=>{step=`${width} Edition metadata, ${part}`;});
   if(process.env.DRASHX_QA_START_FROM==="true")await verifyStagedStartFrom(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`,part=>{step=`${width} Start from a translation, ${part}`;});
   if(process.env.DRASHX_QA_RELEASE==="true")await verifyStagedRelease(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`,part=>{step=`${width} Release #768, ${part}`;});
   if(dec29){step=`${width} Release #818`;for(const [name,error] of await verifyStagedDec29(page,origin,width,`${process.env.GITHUB_RUN_ID}-${process.env.GITHUB_RUN_ATTEMPT}`))miss(width,name,error);}
   if(process.env.DRASHX_QA_STATUS==="true")await verifyStagedStatus(page,origin,width,part=>{step=`${width} Followed status, ${part}`;});
   if(process.env.DRASHX_QA_NOTIFICATIONS==="true")await verifyStagedNotifications(page,origin,width,part=>{step=`${width} Notifications, ${part}`;});
   // Neither needs the avatar maker, so neither depends on the icon check.
   step=`${width} verify synthetic profile save and restore`;await verifyStagedProfileSave(page,origin,width);
   step=`${width} verify synthetic Name save and restore`;await verifyStagedOneName(page,origin,width);
   // Last, because it signs this browser out.
   if(process.env.DRASHX_QA_PUBLIC_HEADER==="true"){step=`${width} read the public profile header`;await verifyStagedPublicHeader(page,origin,width);}
   assert.deepEqual(faults,[]);console.log(`${width}: protected sign-in/search/commentary/save/cleanup and reader/translation controls PASS`);
  }finally{if(createdTitle){
    try{
      // Recovery stays inside the exact authorized staging project and removes only the unique generated note.
      await page.goto(origin+`/projects/${project}/commentary/matthew/1`);
      const recoveryPane=await openNote();
      const recoveryCard=recoveryPane.locator("[data-commentary-card]").filter({has:page.getByText(createdTitle,{exact:true})});
      if(await recoveryCard.count()===1)await deleteOwnFixture(recoveryPane,createdTitle);
      else if(await recoveryCard.count()>1)throw Error("Ambiguous QA note");
    }catch{console.error("Synthetic QA note may remain; inspect the dedicated staging project only.");}
   }await ctx.close();}
 }
 if(missed.length)process.exitCode=1;
}catch(error){console.error(`Protected staging QA failed at: ${step}. Reason: ${safeReason(error)}. Sensitive transport/browser diagnostics suppressed.`);process.exitCode=1;}
finally{await browser?.close();}
