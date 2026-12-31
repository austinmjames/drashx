// The header holds one search and no second way to the books (#578, AUS-328). Public pages of a local build; no database.
// Usage: DRASHX_TEST_URL=http://127.0.0.1:3000 node scripts/verify-header-search-browser.mjs   (DRASHX_SHOTS=folder for pictures)
import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import {chromium} from "playwright-core";
const base=process.env.DRASHX_TEST_URL??"http://127.0.0.1:4397",shots=process.env.DRASHX_SHOTS;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args,headless:true});
try{
 await Promise.all([[320,"light"],[390,"dark"],[768,"light"],[1280,"dark"]].map(async([width,colorScheme])=>{
  const context=await browser.newContext({viewport:{width,height:850},hasTouch:width<1024,isMobile:width<768,colorScheme,reducedMotion:"reduce",serviceWorkers:"block"});
  await context.route("**/*",r=>new URL(r.request().url()).origin===base?r.continue():r.abort());
  const page=await context.newPage();page.setDefaultTimeout(15000);const faults=[];page.on("pageerror",e=>faults.push(e.message));
  const search=page.getByRole("search",{name:"DrashX search"}),box=search.getByRole("combobox",{name:"Search DrashX"});
  for(const path of ["/browse","/research/resources","/read/genesis/1"]){
   await page.goto(base+path);await box.waitFor();await page.waitForTimeout(700);
   assert.equal(await page.locator("header").getByRole("button",{name:/Browse books/}).count(),0,path);
   assert.deepEqual(await search.getByRole("button").evaluateAll(all=>all.map(el=>el.getAttribute("aria-label")??el.textContent)),["Search type: All","Submit search"],path);
   const [outer,field]=await Promise.all([search.boundingBox(),search.locator("[data-search-field]").boundingBox()]);assert(Math.abs(outer.width-field.width)<1&&field.height>=44,"the field has the whole width");
   for(const dir of ["rtl","ltr"]){await page.evaluate(dir=>{document.documentElement.dir=dir;},dir);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),`${path} ${dir}`);}
  }
  await page.goto(base+"/research/resources");await box.waitFor();await page.waitForTimeout(700);
  if(shots)await page.screenshot({path:`${shots}/header-${width}.png`,clip:{x:0,y:0,width,height:260}});
  // The shortcut, one type, Escape in both layers, then a typed chapter.
  await page.keyboard.press("Control+k");assert(await box.evaluate(el=>el===document.activeElement));
  const type=search.getByRole("button",{name:/^Search type/});await type.click();await search.getByRole("menuitemradio",{name:"All"}).waitFor();await page.keyboard.press("Escape");assert(await type.evaluate(el=>el===document.activeElement));
  await box.fill("Genesis 5");await search.getByRole("option",{name:/Genesis 5/}).first().waitFor();await box.press("Escape");assert.equal(await box.inputValue(),"");assert.equal(await search.getByRole("listbox").count(),0);
  await box.fill("Genesis 5");await box.press("Enter");await page.waitForURL(/\/read\/genesis\/5/);
  // The chapter picker of the reader, and Library, still lead to the books.
  await page.getByRole("button",{name:"Choose book and chapter: Genesis 5",exact:true}).click();const picker=page.getByRole("dialog",{name:"Genesis",exact:true});await picker.getByRole("button",{name:"Chapter 6",exact:true}).click();await page.waitForURL(/\/read\/genesis\/6/);
  await page.locator("a[href=\"/browse\"]").filter({visible:true}).first().click();await page.waitForURL(/\/browse/);
  assert.deepEqual(faults,[]);await context.close();console.log(width,colorScheme,"one header search, shortcut, typed chapter, reader picker, Library PASS");
 }));
}finally{await browser.close();}
