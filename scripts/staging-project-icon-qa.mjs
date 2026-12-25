import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow
// with its synthetic owner account. Never modify a project with a saved badge.
export async function verifyStagedProjectIcon(page,origin,width) {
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
