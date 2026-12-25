import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow with its synthetic owner account.
// It changes one field, the status line, and puts it back. A profile it does not recognise is left alone.
export async function verifyStagedProfileSave(page,origin,width) {
 const profileUrl=origin+"/profile",ours=`Synthetic profile QA ${width}`;
 const bar=tab=>tab.locator("[data-profile-save-bar]"),save=tab=>tab.getByRole("button",{name:/^Save (profile|changes)$/}),status=tab=>tab.getByRole("textbox",{name:"Status update",exact:true});
 const open=async tab=>{await tab.goto(profileUrl);assert.equal(new URL(tab.url()).origin+new URL(tab.url()).pathname,profileUrl,"fixture scope changed");await status(tab).waitFor();await tab.waitForTimeout(500);};
 const saved=tab=>tab.waitForURL(url=>url.origin===origin&&(url.pathname==="/profile/view"||url.pathname.startsWith("/people/")));
 await open(page);
 // The editor before #640 always shows its Save button.
 if(await save(page).count()){console.log(width+": profile Save bar NOT CHECKED, this deployment has the earlier editor");return;}
 const original=await status(page).inputValue();
 assert(!original.startsWith("Synthetic profile QA"),"an earlier run left its status; restore the synthetic profile first");
 const older=await page.context().newPage();older.setDefaultTimeout(16000);
 let attempted=false;
 try{
  await open(older);
  assert.equal(await bar(page).count(),0,"Save bar without a change");
  await status(page).fill(ours);await bar(page).waitFor();
  const box=await bar(page).boundingBox(),view=page.viewportSize();assert(box&&box.y>=0&&box.y+box.height<=view.height&&box.x>=0&&box.x+box.width<=view.width,"Save bar is off the screen");
  const nav=page.locator("[data-mobile-workspace-bar]").filter({visible:true});if(await nav.count()){const below=await nav.first().boundingBox();assert(box.y+box.height<=below.y+1,"Save bar covers the navigation");}
  await status(page).fill(original);await bar(page).waitFor({state:"detached"});
  await status(page).fill(ours);attempted=true;await save(page).click();await saved(page);
  await open(page);assert.equal(await status(page).inputValue(),ours,"saved status did not persist");assert.equal(await bar(page).count(),0);
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(width+": profile Save bar only with changes, saved and reopened PASS");
  await status(older).fill(ours+" older tab");await save(older).click();await older.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();
  assert.equal(await status(older).inputValue(),ours+" older tab","a refused save lost what was typed");
  await open(page);assert.equal(await status(page).inputValue(),ours,"an older tab changed the profile");
  console.log(width+": older profile tab refused and its text kept PASS");
 }finally{
  await older.close();
  if(attempted){
   // Recover after a lost or failed result only if the status is the one written here.
   try{
    await open(page);
    if(await status(page).inputValue()!==original){
     assert.equal(await status(page).inputValue(),ours,"unexpected status; refusing to restore");
     await status(page).fill(original);await save(page).click();await saved(page);await open(page);
    }
    assert.equal(await status(page).inputValue(),original);
    console.log(width+": synthetic profile status restored PASS");
   }catch{
    console.error("Synthetic profile status may remain; inspect the synthetic staging owner's profile only.");
    throw Error("Synthetic profile cleanup could not be verified");
   }
  }
 }
}
