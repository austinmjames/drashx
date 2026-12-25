import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow
// with its synthetic owner account. Never modify a project with a saved icon.
export async function verifyStagedProjectIcon(page,origin,width) {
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
  await shield.check({force:true});assertProject();attempted=true;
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
