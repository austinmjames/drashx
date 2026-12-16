import assert from "node:assert/strict";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";
const base = process.env.DRASHX_TEST_BASE ?? "http://127.0.0.1:4524";
const paths = ["/browse/tanakh/torah/genesis", "/read/genesis/1", "/read/matthew/5"];
const browser = await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
try {
  for (const path of paths) {
    const response = await fetch(base+path,{headers:{"user-agent":"Googlebot"}});
    assert.equal(response.status,200);
    const html = await response.text();
    assert.match(html, /aria-label="Breadcrumb"/);
    assert.match(html, /"@type":"BreadcrumbList"/);
    if(path.includes("/browse")) assert.match(html, /Genesis — Hebrew &amp; English, 50 chapters/);
  }
  for(const [width,theme] of [[320,"dark"],[390,"light"],[768,"dark"],[1280,"light"]]) {
    const context = await browser.newContext({viewport:{width,height:900},colorScheme:theme,hasTouch:width<768});
    const page = await context.newPage();
    const errors=[];
    page.on("pageerror",e=>errors.push(e.message));
    for(const path of paths) {
      await page.goto(base+path);
      const crumbs = page.getByRole("navigation",{name:"Breadcrumb",exact:true});
      await crumbs.waitFor();
      const actual = await crumbs.locator("li").evaluateAll(items=>items.map(li=>({
        name:li.textContent.trim(),
        path:li.querySelector("a")?.getAttribute("href") ?? location.pathname,
      })));
      const json = await page.locator('script[type="application/ld+json"]').evaluateAll(scripts=>scripts.map(s=>JSON.parse(s.textContent)).find(x=>x["@type"]==="BreadcrumbList"));
      assert.deepEqual(actual,json.itemListElement.map(row=>({name:row.name,path:new URL(row.item).pathname})));
      assert.equal(await crumbs.locator('[aria-current="page"]').count(),1);
      assert.ok(await crumbs.getByRole("link",{name:"Browse texts",exact:true}).evaluate(el=>el.getBoundingClientRect().height>=44));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(path.includes("/browse")) {
        await page.getByText(/Genesis moves from creation/).waitFor();
        assert.equal(await page.getByRole("list",{name:"Chapters",exact:true}).getByRole("link").count(),50);
        const next=page.getByRole("list",{name:"Related books",exact:true}).getByRole("link",{name:"Exodus",exact:true});
        await next.focus();
        assert(await next.evaluate(el=>el.matches(":focus-visible")));
        await next.press("Enter");
        await page.waitForURL("**/browse/tanakh/torah/exodus");
      }
    }
    assert.deepEqual(errors,[]);
    await context.close();
    console.log(width+"px "+theme+": visible, crawlable breadcrumbs match structured data");
  }
} finally {await browser.close();}
