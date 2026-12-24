// Run against an isolated local reader (no hosted credentials).
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";
const base=process.env.DRASHX_TEST_URL??"http://127.0.0.1:4397";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args,headless:true});
try {
  for (const width of [320,390,768,1280,1920]) {
    const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
    await page.goto(base+"/read/genesis/1");
    const first=page.locator('[data-reader-sticky-header][data-reader-header-key="genesis:1"]');
    await first.waitFor();
    assert.equal(await page.locator("[data-reader-sticky-header]").count(),1);
    assert.equal(await page.getByRole("button",{name:"Browse books and chapters",exact:true}).count(),0);
    assert.equal(await page.locator("header [data-mobile-header-direct]:visible").count(),0,"Sticky reader must not duplicate the global book/chapter control");
    assert.equal(await first.evaluate(el=>getComputedStyle(el).backgroundColor===getComputedStyle(document.body).backgroundColor),true);
    const persistentOptions=await first.getByRole("button",{name:"Reader options",exact:true}).elementHandle();
    await page.waitForFunction(()=>Boolean(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height")));
    assert.equal(await page.locator('header[data-workspace-route="true"] [data-site-only-navigation]:visible').count(),0);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
    const chapter=first.getByRole("button",{name:"Choose book and chapter: Genesis 1",exact:true});
    assert.equal(await first.getByRole("button",{name:/Choose (book|chapter):/}).count(),0);
    for(const control of [chapter,first.getByRole("button",{name:"Reader options",exact:true})]){
      const box=await control.boundingBox();assert(box&&box.width>=44&&box.height>=44,JSON.stringify(box));
    }
    await chapter.click();
    let dialog=page.getByRole("dialog",{name:"Genesis",exact:true});
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("button",{name:"Chapter 1",exact:true}).getAttribute("aria-current"),"location");
    assert.equal(await dialog.getByRole("button",{name:"All religions",exact:true}).count(),0);
    await dialog.getByRole("button",{name:"Go up one level"}).click();
    dialog=page.getByRole("dialog",{name:"Torah",exact:true});
    await dialog.waitFor();
    await dialog.getByRole("button",{name:"Exodus",exact:true}).waitFor();
    await dialog.getByRole("button",{name:"Go up one level"}).click();
    dialog=page.getByRole("dialog",{name:"Hebrew Bible",exact:true});
    await dialog.waitFor();
    await dialog.getByRole("button",{name:"Go up one level"}).click();
    dialog=page.getByRole("dialog",{name:"Judaism",exact:true});
    await dialog.getByRole("button",{name:"Go up one level"}).click();
    dialog=page.getByRole("dialog",{name:"All religions",exact:true});
    await dialog.waitFor();
    assert.deepEqual((await dialog.locator("[data-choice]").allTextContents()).map(s=>s.trim()),["Judaism","Christianity","Islam","Latter Day Saints"]);
    assert.equal(await dialog.getByRole("button",{name:"Go up one level"}).count(),0);
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    assert(await chapter.evaluate(node=>node===document.activeElement));
    await chapter.click();
    dialog=page.getByRole("dialog",{name:"Genesis",exact:true});
    await dialog.waitFor();
    assert.equal(await dialog.getByRole("button",{name:"Chapter 1",exact:true}).getAttribute("aria-current"),"location");
    await dialog.getByRole("button",{name:"Chapter 2",exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await dialog.waitFor({state:"hidden"});
    await first.getByRole("button",{name:"Reader options",exact:true}).click();
    const options=page.getByRole("dialog",{name:"Reader options",exact:true});
    await options.getByRole("group",{name:"Languages",exact:true}).waitFor();
    await page.keyboard.press("Escape");
    await options.waitFor({state:"hidden"});
    // Header remains fixed during in-chapter scrolling, below global nav.
    await page.locator('[id="Gen.1.12"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.waitForFunction(()=>{
      const h=document.querySelector('[data-reader-sticky-header][data-reader-header-key="genesis:1"]');
      const global=document.querySelector('header[data-workspace-route]');
      return h&&global&&Math.abs(h.getBoundingClientRect().top-global.getBoundingClientRect().bottom)<=2;
    });
    // Load next chapter by reaching last verse; the next header replaces the
    // former one and is itself sticky (no book/chapter state mismatch).
    await page.locator('[id="Gen.1.31"]').evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}));
    const second=page.locator('[data-reader-sticky-header][data-reader-header-key="genesis:2"]');
    await page.locator('[data-reader-key="genesis:2"]').waitFor({timeout:30000});
    await page.locator('[id="Gen.2.10"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.waitForFunction(()=>{
      const h=document.querySelector('[data-reader-sticky-header][data-reader-header-key="genesis:2"]');
      const global=document.querySelector('header[data-workspace-route]');
      return h&&global&&Math.abs(h.getBoundingClientRect().top-global.getBoundingClientRect().bottom)<=2;
    });
    await second.waitFor();
    await page.waitForURL("**/read/genesis/2");
    assert.equal(await page.locator("[data-reader-sticky-header]").count(),1);
    assert.equal(await persistentOptions.evaluate(node=>node.isConnected && node===document.querySelector("[data-reader-sticky-header] button[aria-label=\"Reader options\"]")),true);
    await page.locator('[data-reader-sticky-header][data-reader-header-key="genesis:2"][data-reader-active="true"]').waitFor();
    // Verse anchor clears both sticky surfaces.
    const bounds=await page.locator('[id="Gen.2.10"]').evaluate(el=>({
      top:el.getBoundingClientRect().top,
      bottom:document.querySelector('[data-reader-sticky-header][data-reader-header-key="genesis:2"]').getBoundingClientRect().bottom
    }));assert(bounds.top>=bounds.bottom-1,JSON.stringify(bounds));
    await page.locator('[id="Gen.1.15"]').evaluate(el=>el.scrollIntoView({block:"start",behavior:"instant"}));
    await page.waitForURL("**/read/genesis/1");
    // RTL chrome and pointed Hebrew text remain inside viewport.
    await page.evaluate(()=>{document.documentElement.dir="rtl";});
    await chapter.click();
    const rtl=page.getByRole("dialog",{name:"Genesis",exact:true});
    await rtl.getByRole("button",{name:"Go up one level"}).click();
    await page.getByRole("dialog",{name:"Torah",exact:true}).waitFor();
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.keyboard.press("Escape");
    await page.goto(base+"/read/genesis/1?v=12");
    await page.locator('[id="Gen.1.12"]').waitFor();
    await page.waitForFunction(()=>{
      const anchor=document.getElementById("Gen.1.12"),h=document.querySelector("[data-reader-sticky-header]");
      return anchor&&h&&anchor.getBoundingClientRect().top>=h.getBoundingClientRect().bottom-1&&anchor.getBoundingClientRect().top<innerHeight;
    });
    if(width===390){
      await page.goto(base+"/read/1-nephi/1");
      const lds=page.locator('[data-reader-sticky-header][data-reader-header-key="1-nephi:1"]');
      await lds.getByRole("button",{name:"Choose book and chapter: 1 Nephi 1"}).click();
      await page.getByRole("dialog",{name:"1 Nephi",exact:true}).getByRole("button",{name:"Go up one level"}).click();
      const books=page.getByRole("dialog",{name:"Book of Mormon",exact:true});
      await books.getByRole("button",{name:"2 Nephi",exact:true}).waitFor();
      await page.keyboard.press("Escape");
      await books.waitFor({state:"hidden"});
    }
    await page.close();
    console.log("Sticky reader menu keyboard/touch, book hierarchy, chapter options, transitions and anchors",width,"PASS");
  }
}finally{await browser.close();}
