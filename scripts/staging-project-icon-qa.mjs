import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow
// with its synthetic owner account. Never modify a project with a saved icon,
// or a profile with a saved avatar. The deployment decides which maker is
// checked: the shared one (#622) or the one before it.
export async function verifyStagedProjectIcon(page,origin,width,{verifyNavAvatar=false,verifyNavHead=false}={}) {
 const projectUrl=origin+"/projects/staging-reader-qa";
 await page.goto(projectUrl);assert.equal(new URL(page.url()).origin+new URL(page.url()).pathname,projectUrl,"fixture scope changed");
 await page.getByRole("button",{name:"Edit project icon",exact:true}).click();
 const dialog=page.getByRole("dialog",{name:"Project icon",exact:true}),shared=dialog.getByRole("tab",{name:"Shape",exact:true}),earlier=dialog.getByRole("listbox",{name:"Quick presets"});
 await shared.or(earlier).first().waitFor();
 // Nothing has been chosen, and each check starts by loading the page again.
 if(await shared.count()){await verifyIconMaker(page,origin,width);await verifyAvatarMaker(page,origin,width,verifyNavAvatar,verifyNavHead);}
 else {assert(!verifyNavAvatar,"Navigation avatar QA requires the shared maker");await verifyEarlierMaker(page,origin,width);}
}

// Tab, group and choice. Styles come first: a color is offered only for something worn.
const recipe=[["Hair","Style","Braid"],["Mouth",/^(Lip color|Lipstick)$/,"Berry"],["Beard","Beard","Full"],["Beard","Color","Silver"],["Hat","Style","Fedora"],["Hat","Color","Brown"],["Hat","Second color","Red"],["Outfit","Color","Navy"],["Outfit","Second color","Sand"],["Glasses","Style","Round"],["Glasses","Color","Green"],["Glasses","Second color","Gold"]];
const chosen={hair:"braid",lipColor:"berry",beard:"full",beardColor:"silver",hat:"fedora",hatColor:"brown",hatSecond:"red",outfitColor:"navy",outfitSecond:"sand",glasses:"round",glassesColor:"green",glassesSecond:"gold"};
async function eachChoice(dialog,act) {
 for(const [tab,group,name] of recipe){await dialog.getByRole("tab",{name:tab,exact:true}).click();await act(dialog.getByRole("group",{name:group,exact:true}).getByRole("radio",{name,exact:true}),`${tab}, ${group}: ${name}`);}
}
/** The maker before #646 has no lip color, separate beard color or second colors. */
async function hasSecondColors(dialog) {
 const mouth=dialog.getByRole("tab",{name:"Mouth",exact:true});if(!await mouth.count())return false;
 await mouth.click();return await dialog.getByRole("group",{name:/^(Lip color|Lipstick)$/}).count()===1;
}

/** Signed out, on the Register form. Nothing is submitted: no account, no email. */
export async function verifyStagedRegistrationAvatar(page,origin,width) {
 const sent=[],watch=request=>{if(request.method()!=="GET")sent.push(request.method());};page.on("request",watch);
 try{
  await page.goto(origin+"/register");await page.getByRole("heading",{name:"Register",exact:true}).waitFor();await page.waitForTimeout(500);
  const maker=page.getByRole("button",{name:/^(Create|Edit) avatar$/}),dialog=page.getByRole("dialog",{name:"Avatar",exact:true}),field=page.locator('input[name="registration_avatar"]');
  if(!await maker.count()){console.log(width+": registration avatar NOT CHECKED, it is switched off on staging");return;}
  const cancel=dialog.getByRole("button",{name:"Cancel",exact:true}),braid=dialog.getByRole("radio",{name:"Braid",exact:true});
  await maker.click();await dialog.getByRole("tab",{name:"Hair",exact:true}).click();await braid.check();
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await cancel.click();await page.getByRole("button",{name:"Discard changes",exact:true}).click();await dialog.waitFor({state:"hidden"});assert.equal(await field.inputValue(),"","a cancelled avatar was kept");
  await maker.click();
  if(!await hasSecondColors(dialog)){await cancel.click();console.log(width+": registration avatar cancelled PASS, new colors NOT CHECKED, this deployment has the earlier maker");return;}
  await eachChoice(dialog,choice=>choice.check());
  await dialog.getByRole("button",{name:"Save avatar",exact:true}).click();await dialog.waitFor({state:"hidden"});
  const kept=JSON.parse(await field.inputValue());for(const [key,value] of Object.entries(chosen))assert.equal(kept[key],value,"registration avatar lost "+key);
  await maker.click();await eachChoice(dialog,async(choice,what)=>assert(await choice.isChecked(),"not kept: "+what));
  await cancel.click();await dialog.waitFor({state:"hidden"});assert.deepEqual(JSON.parse(await field.inputValue()),kept);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(sent,[],"the Register page sent something");
  console.log(width+": registration avatar cancelled, all colors kept on the form and reopened, nothing submitted PASS");
 }finally{page.off("request",watch);await page.goto(origin+"/login");}
}

/** The synthetic owner's avatar: saved, reloaded, and put back to the default. */
async function verifyAvatarMaker(page,origin,width,verifyNavAvatar=false,verifyNavHead=false) {
 const profileUrl=origin+"/profile",edit=page.getByRole("button",{name:"Edit avatar",exact:true}),dialog=page.getByRole("dialog",{name:"Avatar",exact:true});
 const plain=edit.locator('[data-avatar="default"]'),saved=edit.locator('[data-avatar="custom"]');
 const braid=dialog.getByRole("radio",{name:"Braid",exact:true}),save=dialog.getByRole("button",{name:"Save avatar",exact:true});
 const open=async()=>{await page.goto(profileUrl);assert.equal(new URL(page.url()).origin+new URL(page.url()).pathname,profileUrl,"fixture scope changed");await plain.or(saved).waitFor();};
 const hair=async()=>{await edit.click();await dialog.getByRole("tab",{name:"Hair",exact:true}).click();};
 let attempted=false;
 try{
  await open();
  for(let i=0;i<20&&!await edit.isEnabled();i++)await page.waitForTimeout(250);
  assert(await edit.isEnabled(),"the avatar maker is switched off on staging");
  // A saved avatar is someone else's fixture state; no edits permitted.
  assert.equal(await plain.count(),1,"expected the synthetic owner's default avatar");
  await hair();assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  await braid.check();
  const colors=await hasSecondColors(dialog);if(colors)await eachChoice(dialog,choice=>choice.check());
  attempted=true;
  await save.click();await dialog.waitFor({state:"hidden"});await saved.waitFor();
  await open();await saved.waitFor();await hair();assert(await braid.isChecked(),"saved avatar did not persist");
  if(colors)await eachChoice(dialog,async(choice,what)=>assert(await choice.isChecked(),"not saved: "+what));
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await dialog.waitFor({state:"hidden"});
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(width+": avatar saved, reopened and layout PASS");
  console.log(width+(colors?": lip, beard, hat, outfit and glasses colors saved and reopened PASS":": new avatar colors NOT CHECKED, this deployment has the earlier maker"));
  if(verifyNavAvatar)await verifyStagedNavigationAvatar(page,origin,width,await saved.getAttribute("src"),verifyNavHead);
 } finally {
  if(attempted){
   // Recover after a lost or failed result only if the avatar is the one chosen here.
   try {
    await open();
    if(await plain.count()!==1){
      await hair();assert(await braid.isChecked(),"unexpected fixture avatar; refusing to reset");
      await dialog.getByRole("button",{name:"Use the default",exact:true}).click();await save.click();
      await dialog.waitFor({state:"hidden"});await open();await plain.waitFor();
      console.log(width+": synthetic avatar restored to the default PASS");
    }
   }catch{
     console.error("Synthetic avatar may remain; inspect the synthetic staging owner's profile only.");
     throw Error("Synthetic avatar cleanup could not be verified");
   }
  }
 }
}

/** Read the just-saved synthetic avatar on a fresh workspace tab. Both rails and
 * the hidden header must request the same transparent SVG, and the sheet must
 * still use the unmodified portrait. No profile or project writes here. The
 * calling avatar check's finally block restores the saved synthetic recipe. */
export async function verifyStagedNavigationAvatar(page,origin,width,regularSrc,headOnly=false) {
 assert(typeof regularSrc==="string"&&/^\/avatars\/[a-z0-9]+\.svg$/u.test(regularSrc),"saved regular SVG avatar missing");
 const suffix=headOnly?"-nav2.svg":"-nav.svg",expected=regularSrc.replace(/\.svg$/u,suffix),workspace=origin+"/projects/staging-reader-qa";
 const fresh=await page.context().newPage(),requests=[],faults=[];
 fresh.setDefaultTimeout(16000);
 const watch=request=>{const url=new URL(request.url());if(url.origin===origin&&url.pathname.startsWith("/avatars/"))requests.push(url.pathname);};
 fresh.on("request",watch);fresh.on("pageerror",()=>faults.push("browser error"));
 try{
  await fresh.goto(workspace);
  assert.equal(new URL(fresh.url()).origin+new URL(fresh.url()).pathname,workspace,"fixture scope changed");
  const nav=fresh.getByRole("navigation",{name:"Workspace navigation",exact:true}).filter({visible:true});
  const profile=nav.getByRole(width<1280?"button":"link",{name:"Profile",exact:true});
  const visible=profile.locator('[data-avatar="custom"]');
  await visible.waitFor();await visible.evaluate(image=>image.decode());
  const size=headOnly?(width>=1280?20:24):36;
  const box=await visible.boundingBox();assert(box&&box.width===size&&box.height===size,`navigation portrait is not a ${size}px square`);
  assert.equal(await visible.getAttribute("src"),expected,"navigation portrait URL does not match the saved avatar");
  assert.deepEqual(await visible.evaluate(image=>{const s=getComputedStyle(image);return [s.filter,s.opacity,s.backgroundColor,s.borderTopLeftRadius];}),["none","1","rgba(0, 0, 0, 0)","0px"],"navigation portrait is not transparent and full color");
  // Both rails are mounted even though one is hidden. If the legacy header is
  // still mounted, it must use exactly the same URL, not fetch full artwork.
  const railImages=fresh.locator('[data-project-navigation] [data-avatar="custom"]');assert.equal(await railImages.count(),2,"expected both mounted rail portraits");
  const navImages=fresh.locator('[data-project-navigation] [data-avatar="custom"], [data-profile-menu] [data-avatar="custom"]');
  assert.deepEqual([...new Set(await navImages.evaluateAll(images=>images.map(image=>image.getAttribute("src"))))],[expected],"navigation variants are duplicated");
  assert.deepEqual(requests.filter(path=>/-nav2?\.svg$/u.test(path)),[expected],"expected one shared navigation SVG request");
  if(!await fresh.locator(`img[src="${regularSrc}"]`).count())assert(!requests.includes(regularSrc),"unexpected full portrait request from hidden navigation");
  if(width<1280){
   await profile.click();
   const sheet=fresh.getByRole("dialog",{name:"Profile",exact:true}),full=sheet.getByRole("link",{name:"View profile",exact:true}).locator('[data-avatar="custom"]');
   await full.waitFor();await full.evaluate(image=>image.decode());
   assert.equal(await full.getAttribute("src"),regularSrc,"profile sheet lost the saved regular portrait");
   await fresh.keyboard.press("Escape");await sheet.waitFor({state:"hidden"});
  }
  if(headOnly){
   // Read the three saved images: the new one is cropped to the head with no
   // backdrop or shadows, and both earlier addresses still give the full art.
   const [head,earlier,regular]=await fresh.evaluate(async paths=>Promise.all(paths.map(async path=>{
    const response=await fetch(path),svg=new DOMParser().parseFromString(await response.text(),"image/svg+xml").documentElement;
    return {ok:response.ok&&svg.nodeName==="svg",box:svg.getAttribute("viewBox"),backdrop:!!svg.querySelector(':scope > rect[width="256"][height="256"]'),shadow:!!svg.querySelector('[filter*="Shadow"]')};
   })),[expected,regularSrc.replace(/\.svg$/u,"-nav.svg"),regularSrc]);
   assert(head.ok&&earlier.ok&&regular.ok,"an avatar address did not return its SVG");
   const [,,side,height]=head.box.split(" ").map(Number);
   assert(side===height&&side>60&&side<216&&!head.backdrop&&!head.shadow,"navigation avatar is not a flat head-only square");
   assert.deepEqual([earlier.box,earlier.backdrop,regular.box,regular.backdrop],["20 24 216 216",false,"20 24 216 216",true],"an earlier avatar address no longer gives the full portrait");
   console.log(width+": head-only navigation avatar, earlier avatar addresses still full portraits PASS");
  }
  assert.deepEqual(faults,[]);
  console.log(width+`: saved navigation avatar ${size}x${size}, one transparent SVG request, regular profile art PASS`);
 }finally{fresh.off("request",watch);await fresh.close();}
}

/** The shared maker's project icon. */
async function verifyIconMaker(page,origin,width) {
 const projectUrl=origin+"/projects/staging-reader-qa";
 const edit=page.getByRole("button",{name:"Edit project icon",exact:true});
 const dialog=page.getByRole("dialog",{name:"Project icon",exact:true});
 const automatic=edit.locator('[data-automatic-badge="true"]'),saved=edit.locator("[data-project-badge]:not([data-automatic-badge])");
 const shield=dialog.getByRole("radio",{name:"Shield",exact:true}),save=dialog.getByRole("button",{name:"Save project icon",exact:true});
 const shape=async()=>{await edit.click();await dialog.getByRole("tab",{name:"Shape",exact:true}).click();};
 const assertProject=()=>assert.equal(new URL(page.url()).origin+new URL(page.url()).pathname,projectUrl,"fixture scope changed");
 let attempted=false;
 try{
  await page.goto(projectUrl);assertProject();await edit.waitFor();
  // An existing icon is someone else's fixture state; no edits permitted.
  assert.equal(await automatic.count(),1,"expected untouched automatic synthetic project icon");
  await shape();
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await shield.check();assertProject();attempted=true;
  await save.click();await dialog.waitFor({state:"hidden"});await saved.waitFor();
  await page.reload();assertProject();await saved.waitFor();
  await shape();assert(await shield.isChecked(),"saved shape did not persist");
  await dialog.getByRole("button",{name:"Cancel",exact:true}).click();await dialog.waitFor({state:"hidden"});
  console.log(width+": project icon saved, reopened and layout PASS");
 } finally {
  if(attempted){
   // Recover after a lost or failed result only if the fixture has our shape.
   try {
    await page.goto(projectUrl);assertProject();await edit.waitFor();
    if(await automatic.count()!==1){
      await shape();assert(await shield.isChecked(),"unexpected fixture icon; refusing to reset");
      await dialog.getByRole("button",{name:"Use the default",exact:true}).click();await save.click();
      await dialog.waitFor({state:"hidden"});await automatic.waitFor();
      await page.reload();assertProject();await automatic.waitFor();
      console.log(width+": synthetic icon restored to automatic PASS");
    }
   }catch{
     console.error("Synthetic project icon may remain; inspect staging-reader-qa only. No other project was touched.");
     throw Error("Synthetic icon cleanup could not be verified");
   }
  }
 }
}

/** The maker before it. Remove once no deployment has it. */
async function verifyEarlierMaker(page,origin,width) {
 const projectUrl=origin+"/projects/staging-reader-qa";
 const edit=page.getByRole("button",{name:"Edit project icon",exact:true});
 const dialog=page.getByRole("dialog",{name:"Project icon",exact:true});
 const automatic=edit.locator('[data-automatic-badge="true"]');
 const rich=edit.locator("[data-rich-project-badge]");
 const presets=dialog.getByRole("listbox",{name:"Quick presets"}).getByRole("option");
 const close=dialog.getByRole("button",{name:"Close project icon editor",exact:true});
 let attempted=false,presetIndex=-1;
 const assertProject=()=>assert.equal(new URL(page.url()).origin+new URL(page.url()).pathname,projectUrl,"fixture scope changed");
 try{
  await page.goto(projectUrl);assertProject();
  await edit.waitFor();
  // Existing custom badge = someone else's fixture state; no edits permitted.
  assert.equal(await automatic.count(),1,"expected untouched automatic synthetic project icon");
  try {
    const mobile=page.locator('[data-project-context="mobile"] button').first();
    if(width<768){await mobile.waitFor();assert.equal(await mobile.evaluate(e=>getComputedStyle(e).backgroundColor),"rgba(0, 0, 0, 0)");}
  }catch(e){throw Error("Flat mobile project selector failed",{cause:e});}
  await edit.click();await dialog.getByRole("img",{name:"Staging Reader QA icon preview",exact:true}).waitFor();
  assert.equal(await dialog.getByRole("group",{name:"Preview background options"}).count(),0);
  const preview=dialog.getByRole("img",{name:"Staging Reader QA icon preview",exact:true});
  const artwork=await preview.innerHTML();
  assert(!artwork.includes("-sheen")&&!artwork.includes("-bevel"));
  assert.equal(await preview.evaluate(e=>getComputedStyle(e).filter),"none");
  assert(await dialog.evaluate(e=>e.scrollWidth<=e.clientWidth+1));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const count=await presets.count();assert(count>=2);
  for(let i=0;i<count;i++)if(await presets.nth(i).getAttribute("aria-selected")!=="true"){presetIndex=i;break;}
  assert(presetIndex>=0);const preset=presets.nth(presetIndex);await preset.click();
  const tick=preset.locator("[data-project-icon-selected-check]");await tick.waitFor();
  const contrast=await tick.evaluate(e=>{
    const rgb=c=>c.match(/[\d.]+/g).slice(0,3).map(n=>Number(n)/255);
    const lum=c=>rgb(c).map(n=>n<=0.04045?n/12.92:((n+0.055)/1.055)**2.4).reduce((sum,n,i)=>sum+n*[0.2126,0.7152,0.0722][i],0);
    const bg=lum(getComputedStyle(e).backgroundColor),fg=lum(getComputedStyle(e.querySelector("path")).stroke);
    return (Math.max(bg,fg)+0.05)/(Math.min(bg,fg)+0.05);
  });
  assert(contrast>=3,"selected preset tick contrast below 3:1");
  assertProject();attempted=true;
  await dialog.getByRole("button",{name:"Save",exact:true}).click();
  await dialog.waitFor({state:"hidden"});await rich.waitFor();
  await page.reload();assertProject();await rich.waitFor();
  await edit.click();await dialog.getByRole("img",{name:"Staging Reader QA icon preview",exact:true}).waitFor();
  assert.equal(await presets.nth(presetIndex).getAttribute("aria-selected"),"true","saved preset did not persist");
  await close.click();await dialog.waitFor({state:"hidden"});
  console.log(width+": project icon flat art, selected tick "+contrast.toFixed(2)+":1, saved/reopened preset and layout PASS");
 } finally {
  if(attempted){
   // Recover after lost/failed result only if the exact fixture has our
   // selected preset. Never reset an unexpected or preexisting custom icon.
   try {
    await page.goto(projectUrl);assertProject();await edit.waitFor();
    if(await automatic.count()!==1){
      await rich.waitFor();await edit.click();await dialog.getByRole("img",{name:"Staging Reader QA icon preview",exact:true}).waitFor();
      assert.equal(await presets.nth(presetIndex).getAttribute("aria-selected"),"true","unexpected fixture icon; refusing to reset");
      await dialog.getByRole("button",{name:"Reset to automatic",exact:true}).click();
      await dialog.waitFor({state:"hidden"});await automatic.waitFor();
      await page.reload();assertProject();await automatic.waitFor();
      console.log(width+": synthetic icon restored to automatic PASS");
    }
   }catch{
     console.error("Synthetic project icon may remain; inspect staging-reader-qa only. No other project was touched.");
     throw Error("Synthetic icon cleanup could not be verified");
   }
  }
 }
}
