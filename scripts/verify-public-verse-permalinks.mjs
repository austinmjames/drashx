import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const base=process.env.DRASHX_TEST_URL??"http://127.0.0.1:31994";
const get=(path,init={})=>fetch(base+path,{headers:{"user-agent":"Googlebot"},signal:AbortSignal.timeout(20000),...init});
for(const [book,heading,language,dir] of [["genesis","Genesis","hbo","rtl"],["matthew","Matthew","grc","ltr"]]){
  const path=`/read/${book}/1/1`;
  const response=await get(path);assert.equal(response.status,200);
  const html=await response.text();
  assert(html.includes(`<h1 class="`) && html.includes(`${heading} 1:1</h1>`));
  assert(html.includes(`lang="${language}" dir="${dir}"`));
  assert(html.includes(`<link rel="canonical" href="https://www.drashx.com${path}"`));
  assert(html.includes(`<meta name="description" content="`));
  assert(html.includes(`<title>${heading} 1:1 — ${dir==="rtl"?"Hebrew":"Greek"} &amp; English | DrashX</title>`));
  assert(html.includes("BreadcrumbList"));
  assert(html.includes(`/share/${book}/1/1/card.png`));
  const card=await get(`/share/${book}/1/1/card.png`);
  assert.equal(card.status,200);assert.match(card.headers.get("content-type")??"",/image\/png/);
  assert.equal(Buffer.from(await card.arrayBuffer()).subarray(0,8).toString("hex"),"89504e470d0a1a0a");
  console.log(heading,"verse metadata and PNG PASS");
}
assert.match(await (await get("/read/genesis/1/999")).text(), /noindex/i);
assert.equal((await get("/share/genesis/1/999/card.png")).status,404);
const alternate = await get("/read/genesis/01/001",{redirect:"manual"});
assert(alternate.status === 308 || (await alternate.text()).includes("NEXT_REDIRECT"));
assert.doesNotMatch(await (await get("/sitemap-tanakh.xml")).text(),/\/read\/genesis\/1\/1</);
const executablePath=process.env.CHROMIUM_PATH??await bundled.executablePath();
const browser=await chromium.launch({executablePath,args:bundled.args});
try{
  for(const [width,colorScheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme,serviceWorkers:"block"});
    await context.route("**/*",r=>new URL(r.request().url()).origin===new URL(base).origin?r.continue():r.abort());
    const page=await context.newPage();page.setDefaultTimeout(20000);await page.goto(base+"/read/genesis/1?v=1#Gen.1.1");
    const article=page.locator('[id="Gen.1.1"]');await article.waitFor();
    const commentary=article.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true});
    const permalink=article.getByRole("link",{name:"Permalink for Genesis 1:1",exact:true});
    for(const control of [commentary,permalink]){const box=await control.boundingBox();assert(box?.height>=44&&box.width>=44);}
    if(width<768){
      await commentary.tap();
      const dialog=page.getByRole("dialog",{name:/Commentary/});
      await dialog.waitFor();
      await dialog.getByRole("button",{name:"Back to reader"}).click();
      await dialog.waitFor({state:"hidden"});
    }
    await permalink.focus();await page.keyboard.press("Enter");await page.waitForURL("**/read/genesis/1/1");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    const crumb=page.getByRole("navigation",{name:"Breadcrumb",exact:true});await crumb.waitFor();
    const visible=(await crumb.getByRole("listitem").allTextContents()).map(text=>text.trim());
    const structured=(await page.locator('script[type="application/ld+json"]').allTextContents()).map(JSON.parse).find(x=>x["@type"]==="BreadcrumbList");
    assert(structured);assert.deepEqual(visible,structured.itemListElement.map(x=>x.name));
    await page.getByRole("link",{name:"Read the full chapter"}).click();
    await page.waitForURL("**/read/genesis/1?v=1#Gen.1.1");
    await article.waitFor();await context.close();console.log(width+"px permalink and independent commentary controls PASS");
  }
}finally{await browser.close();}
console.log("Verse canonical, original languages, public previews, stable anchors, and phone/desktop independent controls passed.");
