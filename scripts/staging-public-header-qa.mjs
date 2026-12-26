import assert from "node:assert/strict";

// Runs only inside the existing trusted, exact-deployment staging QA workflow. Reads only: it never changes what the
// synthetic owner's profile shows or who can see it, and stands in for the share sheet, so nothing is sent anywhere.

/** One public person page: large picture beside the name, a real joined date, and Share giving only the page's address. */
export async function checkPublicPersonHeader(page,origin,width,handle,own) {
 const address=origin+"/people/"+handle;await page.goto(address);
 const header=page.locator('header[aria-label="Public profile header"]'),share=header.getByRole("button",{name:"Share profile",exact:true});
 await share.waitFor();await header.getByText("@"+handle,{exact:true}).waitFor();
 const art=await header.locator(":scope > div > :first-child").first().boundingBox(),name=await header.getByRole("heading",{level:1}).boundingBox();
 assert(art&&name&&Math.round(art.width)===(width<640?72:96)&&Math.round(art.height)===Math.round(art.width)&&art.x+art.width<=name.x,"picture size or place");
 assert.match(await header.locator("dl time").first().innerText(),/^[A-Z][a-z]{2} \d{1,2}, 20\d\d$/);assert.equal(await header.getByText("Joined",{exact:true}).count(),1);
 const edit=header.getByRole("link",{name:"Edit profile",exact:true});assert.equal(await edit.count(),own?1:0,"Edit is only for the person");if(own)assert.equal(await edit.getAttribute("href"),"/profile");
 const box=await share.boundingBox();assert(box.width>=44&&box.height>=44);
 await page.evaluate(()=>{window.__qaShared=[];Object.defineProperty(navigator,"share",{configurable:true,value:async data=>{window.__qaShared.push(data);}});});
 await share.click();const shared=await page.evaluate(()=>window.__qaShared);assert.equal(shared.length,1);
 const url=new URL(shared[0].url);assert.equal(url.pathname,"/people/"+handle);assert.equal(url.search+url.hash,"","only the public address is shared");
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
}

/** Signed in as the synthetic owner, then as a guest. Signs this browser out, so it runs last. */
export async function verifyStagedPublicHeader(page,origin,width) {
 await page.goto(origin+"/profile");await page.locator('input[name="public_name"]').waitFor();
 const {handle,published}=await page.evaluate(()=>{const form=new FormData(document.querySelector("#profile-editor"));return {handle:form.get("handle"),published:form.has("published")};});
 if(!published||typeof handle!=="string"||!/^[a-z][a-z0-9-]{2,29}$/.test(handle)){console.log(width+": public profile header NOT CHECKED, the synthetic owner's profile is not public");return;}
 await page.goto(origin+"/people/"+handle);await page.getByRole("heading",{level:1}).first().waitFor();
 if(!await page.locator('header[aria-label="Public profile header"]').count()){console.log(width+": public profile header NOT CHECKED, this deployment has the earlier one");return;}
 await checkPublicPersonHeader(page,origin,width,handle,true);
 await page.context().clearCookies();await checkPublicPersonHeader(page,origin,width,handle,false);
 console.log(width+": public profile header, joined date, Edit only for the person, Share gives only the public address, owner and guest PASS");
}
