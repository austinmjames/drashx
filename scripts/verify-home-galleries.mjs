import assert from "node:assert/strict";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const base = process.env.DRASHX_GALLERY_QA_ORIGIN;
assert(base && new URL(base).hostname === "127.0.0.1", "Use a loopback fixture");
const browser = await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
try {
  for(const [width,colorScheme] of [[320,"light"],[390,"dark"],[1280,"light"]]){
    const ctx=await browser.newContext({viewport:{width,height:900},hasTouch:width<768,colorScheme,reducedMotion:"reduce"});
    await ctx.route("**/*",route=>new URL(route.request().url()).origin===base?route.continue():route.abort());
    const page=await ctx.newPage();
    try {
      await page.goto(base,{timeout:120000,waitUntil:"networkidle"});
      await page.getByRole("heading",{name:"Write Bible commentary beside the text.",exact:true}).waitFor();
      assert.equal(await page.getByRole("heading",{name:"Common questions",exact:true}).count(),1);
      assert.equal(await page.locator("video").getAttribute("preload"),"none");
      assert.equal(await page.getByRole("link",{name:"Email support"}).getAttribute("href"),"mailto:support@drashx.com");
      const features=page.getByRole("region",{name:"From passage to project",exact:true});
      const gallery=page.getByRole("region",{name:"See what a book can look like",exact:true});
      assert.match(await features.getByRole("status").textContent(), /1 \/ 3/);
      for (const label of ["Read the original","Write at the verse","Write a longer article"]) {
        await features.getByRole("heading",{name:label,exact:true}).waitFor();
        const shot=features.locator("img");
        await shot.scrollIntoViewIfNeeded();
        await page.waitForFunction(alt=>Array.from(document.images).some(i=>i.alt===alt && i.complete && i.naturalWidth>0),
          await shot.getAttribute("alt"));
        await features.getByRole("button",{name:"Next",exact:true}).press("Enter");
      }
      await features.getByRole("heading",{name:"Read the original",exact:true}).waitFor();
      const frame=gallery.locator("figure > div").filter({has:page.locator("img")});
      const original=await frame.boundingBox();
      for(const slide of ["Matthew Numash Final","Parallel text","Standalone articles"]){
        const heading=gallery.getByRole("heading",{name:slide,exact:true});
        await heading.waitFor();
        await gallery.locator("img").scrollIntoViewIfNeeded();
        await page.waitForFunction(alt=>Array.from(document.images).some(i=>i.alt===alt && i.complete && i.naturalWidth>0),
          await gallery.locator("img").getAttribute("alt"));
        assert.equal(await gallery.locator("img").getAttribute("loading"),"lazy");
        assert.equal((await frame.boundingBox())?.height,original?.height);
        const next=gallery.getByRole("button",{name:"Next",exact:true});
        if(width<768) await next.tap();
        else await next.press("Enter");
      }
      await gallery.getByRole("heading",{name:"Matthew Numash Final",exact:true}).waitFor();
      assert.match(await features.getByRole("status").textContent(), /1 \/ 3/);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      console.log("Homepage gallery passed at "+width+"px "+colorScheme);
    }finally{await ctx.close();}
  }
}finally{await browser.close();}
