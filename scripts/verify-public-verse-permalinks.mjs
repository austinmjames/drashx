import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const base=process.env.DRASHX_TEST_URL??"http://127.0.0.1:31994";
const get=(path,init={})=>fetch(base+path,{headers:{"user-agent":"Googlebot"},...init});
for(const [book,heading,language,dir] of [["genesis","Genesis","hbo","rtl"],["matthew","Matthew","grc","ltr"]]){
  const path=`/read/${book}/1/1`;
  const response=await get(path);assert.equal(response.status,200);
  const html=await response.text();
  assert(html.includes(`<h1 class="`) && html.includes(`${heading} 1:1</h1>`));
  assert(html.includes(`lang="${language}" dir="${dir}"`));
  assert(html.includes(`https://www.drashx.com${path}`));
  assert(html.includes("BreadcrumbList"));
  assert(html.includes(`/share/${book}/1/1/card.png`));
  assert.match((await get(`/share/${book}/1/1/card.png`)).headers.get("content-type")??"",/image\/png/);
}
assert.match(await (await get("/read/genesis/1/999")).text(), /noindex/i);
assert.equal((await get("/share/genesis/1/999/card.png")).status,404);
const alternate = await get("/read/genesis/01/001",{redirect:"manual"});
assert(alternate.status === 308 || (await alternate.text()).includes("NEXT_REDIRECT"));
assert.doesNotMatch(await (await get("/sitemap-tanakh.xml")).text(),/\/read\/genesis\/1\/1</);
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
try{
  for(const [width,colorScheme] of [[320,"dark"],[390,"light"],[1280,"dark"]]){
    const context=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme});
    const page=await context.newPage();await page.goto(base+"/read/genesis/1?v=1#Gen.1.1");
    const article=page.locator('[id="Gen.1.1"]');await article.waitFor();
    const commentary=article.getByRole("button",{name:"Open commentary for Genesis 1:1",exact:true});
    const permalink=article.getByRole("link",{name:"Permalink for Genesis 1:1",exact:true});
    for(const control of [commentary,permalink]){const box=await control.boundingBox();assert(box?.height>=44&&box.width>=44);}
    if(width<768){
      await commentary.tap();
      const dialog=page.getByRole("dialog",{name:/Commentary/});
      await dialog.waitFor();
      await dialog.getByRole("button",{name:/Close/}).first().click();
      await dialog.waitFor({state:"hidden"});
    }
    await permalink.focus();await page.keyboard.press("Enter");await page.waitForURL("**/read/genesis/1/1");
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByRole("link",{name:"Read the full chapter"}).click();
    await page.waitForURL("**/read/genesis/1?v=1#Gen.1.1");
    await article.waitFor();await context.close();
  }
}finally{await browser.close();}
console.log("Verse canonical, original languages, public previews, stable anchors, and phone/desktop independent controls passed.");
