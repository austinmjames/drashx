import assert from "node:assert/strict";

/** Stands in for the device's share sheet and clipboard, so no real share or copy happens. */
export const stubShare=context=>context.addInitScript(()=>{
 window.__shared=[];window.__copied=[];window.__shareMode="sheet";
 Object.defineProperty(navigator,"share",{configurable:true,get:()=>window.__shareMode==="copy"||window.__shareMode==="manual"?undefined:async data=>{
  window.__shared.push(data);if(window.__shareMode==="cancel")throw new DOMException("Canceled","AbortError");if(window.__shareMode==="broken")throw new DOMException("Refused","NotAllowedError");}});
 Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{if(window.__shareMode==="manual")throw new Error("Refused");window.__copied.push(text);}}});
});

/** Share sheet, cancel, a sheet that fails, no sheet, and neither: always the one canonical public address. */
export async function checkShare(page,{label,path,title}){
 const button=page.getByRole("main").getByRole("button",{name:label,exact:true});await button.waitFor();assert.equal(await button.count(),1);
 const box=await button.boundingBox();assert(box.width>=44&&box.height>=44,"44px Share");assert.equal((await button.innerText()).trim(),"","Share is an icon");
 const field=page.getByRole("textbox",{name:"Copy this link",exact:true}),state=()=>page.evaluate(()=>({shared:window.__shared,copied:window.__copied}));
 const mode=value=>page.evaluate(value=>{window.__shared=[];window.__copied=[];window.__shareMode=value;},value);
 const isPublic=url=>{const {origin}=new URL(url);assert.equal(url,origin+path,"Only the canonical public address");};
 await mode("sheet");await button.focus();await page.keyboard.press("Enter");let got=await state();
 assert.equal(got.shared.length,1);assert.deepEqual(Object.keys(got.shared[0]).sort(),["title","url"]);assert.equal(got.shared[0].title,title);isPublic(got.shared[0].url);assert.equal(got.copied.length,0);
 await mode("cancel");await button.click();got=await state();assert.equal(got.shared.length,1);assert.equal(got.copied.length,0,"Canceling is silent");assert.equal(await page.getByText("Link copied.",{exact:true}).count(),0);assert.equal(await field.count(),0);
 for(const value of ["broken","copy"]){await mode(value);await button.click();await page.getByText("Link copied.",{exact:true}).first().waitFor();got=await state();assert.equal(got.copied.length,1);isPublic(got.copied[0]);assert.equal(await field.count(),0);}
 await mode("manual");await button.click();await field.waitFor();isPublic(await field.inputValue());
 await page.waitForFunction(()=>{const e=document.activeElement;return e instanceof HTMLInputElement&&e.selectionEnd-e.selectionStart===e.value.length&&e.value.length>0;});
 assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),"No sideways scroll with the link shown");
 await mode("copy");await button.click();await field.waitFor({state:"hidden"});
}
/** Large artwork at the left, the name beside it. */
export async function checkArt(header,art,width){
 const a=await header.locator(art).first().boundingBox(),h=await header.getByRole("heading",{level:1}).boundingBox();
 assert.equal(Math.round(a.width),width<640?72:96);assert.equal(Math.round(a.height),Math.round(a.width));assert(a.x+a.width<=h.x,"The name sits beside the artwork");
}
