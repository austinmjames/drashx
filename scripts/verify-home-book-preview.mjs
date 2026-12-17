import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";
import chromiumBinary from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const port = process.env.DRASHX_TEST_PORT || "4394";
const base = "http://127.0.0.1:"+port;
const app = spawn(process.execPath, ["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port], {
  env: {...process.env,NEXT_TELEMETRY_DISABLED:"1"},
  stdio: ["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++) {
    try{ready=(await fetch(base)).ok;}catch{await sleep(150);}
  }
  assert(ready);
  browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args});
  for(const [width,motion,scheme] of [[320,"reduce","dark"],[390,"no-preference","light"],[1280,"reduce","light"],[1280,"no-preference","dark"]]){
    const ctx=await browser.newContext({viewport:{width,height:800},colorScheme:scheme,reducedMotion:motion,hasTouch:width<500});
    await ctx.route("**/*",route=>new URL(route.request().url()).origin===base ? route.continue() : route.abort());
    const page=await ctx.newPage();
    const failures=[];
    page.on("pageerror",err=>failures.push(err.message));
    await page.goto(base,{waitUntil:"domcontentloaded"});
    const region=page.getByRole("region",{name:"Picture your commentary in print"});
    const book=region.locator("[data-book-preview]");
    const closed=region.getByRole("button",{name:"Open sample book",exact:true});
    const opened=region.getByRole("button",{name:"Close sample book",exact:true});
    assert.equal(await book.getAttribute("data-open"),"false");
    assert.equal(await closed.getAttribute("aria-expanded"),"false");
    const cover=region.getByRole("img",{name:/Book cover titled Your Commentary/});
    assert.equal(await cover.count(),1);
    assert(await cover.evaluate(el=>{
      const tokens=document.createElement("span");
      tokens.style.backgroundColor="var(--md-sys-color-primary)";
      tokens.style.color="var(--md-sys-color-on-primary)";
      el.append(tokens);
      const computed=getComputedStyle(el), expected=getComputedStyle(tokens);
      const mark=getComputedStyle(el.querySelector('[class*="mark"]'));
      const matches=computed.backgroundColor===expected.backgroundColor
        && computed.color===expected.color && mark.backgroundColor===computed.color;
      tokens.remove();
      return matches;
    }),"Book, title and logo follow the active DrashX colors");
    const sections=await page.getByRole("main").getByRole("heading",{level:2}).allTextContents();
    const demo=sections.findIndex(c=>c.trim()==="See commentary in action");
    assert(demo>=0&&sections[demo+1].trim()==="Picture your commentary in print");
    await book.scrollIntoViewIfNeeded();
    if(motion==="reduce"){
      assert.equal(await book.getAttribute("data-open"),"false");
      assert(await book.locator('[class*="cover"]').first().evaluate(el=>getComputedStyle(el).transitionDuration==="0s"));
      await closed.focus();
      await closed.press("Enter");
    }else{
      await opened.waitFor();
    }
    assert.equal(await opened.getAttribute("aria-expanded"),"true");
    assert.equal(await book.getAttribute("data-open"),"true");
    const spread=region.getByRole("img",{name:/Sample Genesis commentary in an open book/});
    await spread.waitFor();
    assert.equal(await spread.locator('[class*="columns"]').count(),2);
    for (const columns of await spread.locator('[class*="columns"]').all()) {
      assert((await columns.evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(" ").length))===2);
    }
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert((await opened.boundingBox()).height>=44);
    if(width<500) await opened.tap(); else await opened.press("Space");
    await closed.waitFor();
    assert.equal(await book.getAttribute("data-open"),"false");
    assert.deepEqual(failures,[]);
    console.log(width+"px "+scheme+" "+motion+": book layout, sample spread, and open/close passed.");
    await ctx.close();
  }
} finally {
  await browser?.close();
  app.kill();
}
