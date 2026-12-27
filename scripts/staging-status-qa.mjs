import assert from "node:assert/strict";

// Opt-in only, exact deployment, synthetic writer. Needs the three accounts made by scripts/staging-status-fixture.sql, run
// just before, and scripts/staging-status-cleanup.sql afterwards. Opening a status reads it, so each width opens its own
// author's; run the fixture again before a second run. It changes nothing else. (#657)
export async function verifyStagedStatus(page,origin,width,mark){
 const own=width<768?1:2,name=n=>`QA 657 author ${["","one","two"][n]}`;
 const list=page.getByRole("list",{name:"Notifications",exact:true}),row=n=>list.getByRole("listitem").filter({hasText:name(n)});
 const fits=async()=>assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),"the page scrolls sideways");
 const bell=async()=>page.locator('nav a[href^="/review"]:visible').evaluateAll(links=>Math.max(0,...links.map(link=>Number(/(\d+) unread updates?/.exec(link.getAttribute("aria-label")??"")?.[1]??0))));
 // The server may still be sending part of the page.
 const settle=async(what,read,wanted)=>{let last;for(let i=0;i<48;i++){last=await read();if(last===wanted)return;await page.waitForTimeout(250);}mark(`${what}: found ${last}, expected ${wanted}`);assert.equal(last,wanted,what);};
 const open=async()=>{await page.goto(origin+"/review?type=status");await page.getByRole("heading",{name:"Notifications",exact:true}).waitFor();await list.waitFor();};

 mark("the list");
 await open();for(const n of [1,2]){await settle(`author ${n} listed once`,()=>row(n).count(),1);await row(n).getByText(`${name(n)} posted a status update`,{exact:true}).waitFor();await row(n).getByText(`QA 657 status ${n}`,{exact:true}).waitFor();}
 assert.equal(await page.getByText("QA 657 not followed").count(),0,"a status from someone not followed is listed");
 await row(own).locator('img[data-avatar="custom"]').waitFor();await settle("unread mark",()=>row(own).getByRole("img",{name:"Unread",exact:true}).count(),1);await fits();
 const before=await bell();assert(before>=1,"the bell does not count the status");

 mark("open the status");
 await row(own).getByRole("button").click();await page.waitForURL(url=>url.pathname.startsWith("/people/"));
 await page.getByRole("heading",{level:1,name:name(own),exact:true}).waitFor();await page.getByText(`QA 657 status ${own}`,{exact:true}).first().waitFor();await fits();

 mark("read afterwards");
 await open();await settle("unread mark gone",()=>row(own).getByRole("img",{name:"Unread",exact:true}).count(),0);await settle("bell count",bell,before-1);
 console.log(`${width}: followed statuses listed with name and avatar, not-followed left out, opens the profile, bell goes down by one PASS`);
}
