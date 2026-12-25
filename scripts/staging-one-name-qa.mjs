import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow. Sends no email and creates no account.
const next="/browse/verse-of-the-day",path="?next="+encodeURIComponent(next);

/** Signed out: the log in link sits directly under the Register heading, and both links keep the safe return page. */
export async function verifyStagedRegistrationLinks(page,origin,width) {
 await page.goto(origin+"/register"+path);
 const heading=page.getByRole("heading",{name:"Register",exact:true}),login=page.getByRole("link",{name:"Already registered? Log in",exact:true});await heading.waitFor();
 assert.equal(await login.count(),1,"expected one log in link");
 assert.equal(await login.getAttribute("href"),"/login"+path);
 const above=await heading.boundingBox(),link=await login.boundingBox();assert(above&&link&&link.height>=44);
 // Before #641 the link is at the foot of the page.
 if(link.y-(above.y+above.height)>24)console.log(width+": log in link under the Register heading NOT CHECKED, this deployment has it lower down");
 else console.log(width+": log in link directly under the Register heading, return page kept PASS");
 await page.goto(origin+"/register?next=https://example.invalid");await heading.waitFor();
 assert(!(await login.getAttribute("href")).includes("example.invalid"),"an outside return page was kept");
 await page.goto(origin+"/register/check-email"+path);
 assert.equal(await page.getByRole("link",{name:"Go to log in",exact:true}).getAttribute("href"),"/login"+path+"&notice=confirm");
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 console.log(width+": confirmation page returns to log in with its notice, outside return page refused PASS");
}

/** The synthetic owner's Name: saved, reloaded, an older tab refused, and put back. A name that already differs from the
 * one collaborators see must stay as it is, so the switch that joins them is never used here. */
export async function verifyStagedOneName(page,origin,width) {
 const profileUrl=origin+"/profile",mark=` QA ${width}`;
 const name=tab=>tab.getByRole("textbox",{name:"Name",exact:true}),bio=tab=>tab.getByRole("textbox",{name:"Bio",exact:true}),save=tab=>tab.getByRole("button",{name:/^Save (profile|changes)$/}),differs=tab=>tab.locator('input[name="one_name"]');
 const open=async tab=>{await tab.goto(profileUrl);assert.equal(new URL(tab.url()).origin+new URL(tab.url()).pathname,profileUrl,"fixture scope changed");await tab.locator('input[name="public_name"]').waitFor();await tab.waitForTimeout(500);};
 const saved=tab=>tab.waitForURL(url=>url.origin===origin&&(url.pathname==="/profile/view"||url.pathname.startsWith("/people/")));
 // Everything else on the form, and what collaborators see when it differs.
 const rest=tab=>tab.evaluate(()=>{const form=new FormData(document.querySelector("#profile-editor"));return {handle:form.get("handle"),bio:form.get("bio"),status:form.get("status"),published:form.has("published"),switch:document.querySelector('input[name="one_name"]')?.closest("label")?.textContent??null};});
 await open(page);
 if(!await page.locator('input[name="name_revision"]').count()){console.log(width+": one Name NOT CHECKED, this deployment has separate names");return;}
 const original=await name(page).inputValue(),before=await rest(page),differing=await differs(page).count()===1;
 if(!original){console.log(width+": one Name NOT CHECKED, the synthetic owner has no name to restore");return;}
 assert(!/ QA \d+$/.test(original),"an earlier run left its name; restore the synthetic profile first");
 assert(original.length+mark.length<=80);
 if(differing)assert(!await differs(page).isChecked(),"names would be joined without a choice");
 const older=await page.context().newPage();older.setDefaultTimeout(16000);
 let attempted=false;
 try{
  await open(older);
  await name(page).fill(original+mark);attempted=true;await save(page).click();await saved(page);
  await open(page);assert.equal(await name(page).inputValue(),original+mark,"saved name did not persist");
  assert.deepEqual(await rest(page),before,"saving the name changed something else");
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  console.log(width+": Name saved and reopened, username and other fields unchanged PASS");
  console.log(width+(differing?": a differing collaborator name kept, joining is still a choice PASS":": differing collaborator name NOT CHECKED, the synthetic owner has one name"));
  // The older tab changes two fields; neither may be saved.
  await name(older).fill(original+mark+" older");await bio(older).fill(before.bio+" older");await save(older).click();await older.getByRole("alert").filter({hasText:"Your profile changed elsewhere"}).waitFor();
  assert.equal(await name(older).inputValue(),original+mark+" older","a refused save lost what was typed");
  await open(page);assert.equal(await name(page).inputValue(),original+mark,"an older tab changed the name");assert.deepEqual(await rest(page),before,"a refused save was partly kept");
  console.log(width+": older tab refused with nothing half saved PASS");
 }finally{
  await older.close();
  if(attempted){
   // Recover after a lost or failed result only if the name is the one written here.
   try{
    await open(page);
    if(await name(page).inputValue()!==original){
     assert.equal(await name(page).inputValue(),original+mark,"unexpected name; refusing to restore");
     await name(page).fill(original);await save(page).click();await saved(page);await open(page);
    }
    assert.equal(await name(page).inputValue(),original);assert.deepEqual(await rest(page),before);
    console.log(width+": synthetic Name restored PASS");
   }catch{
    console.error("Synthetic Name may remain; inspect the synthetic staging owner's profile only.");
    throw Error("Synthetic Name cleanup could not be verified");
   }
  }
 }
}
