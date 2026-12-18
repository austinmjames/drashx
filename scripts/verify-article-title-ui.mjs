// Exercise the real editor with only disposable account and introduction fixtures.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { setTimeout as sleep } from "node:timers/promises";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const owner = "00000000-0000-4000-8000-000000000981";
const user = { id: owner, email: "article-fixture@example.test", role: "authenticated", aud: "authenticated", app_metadata:{}, user_metadata:{} };
const project = { id: 6, slug: "article-fixture", title: "Article fixture", owner_id: owner };
const rows = [];
let writes = 0;
const fixture = createServer(async (req,res) => {
  const url = new URL(req.url, "http://localhost");
  const eq = name => url.searchParams.get(name)?.replace(/^eq\./, "");
  const send = (value, code=200) => {
    if (req.headers.accept?.includes("object") && Array.isArray(value)) value=value[0]??null;
    res.writeHead(code,{"Content-Type":"application/json"}).end(JSON.stringify(value));
  };
  switch (url.pathname.split("/").at(-1)) {
    case "user": return req.headers.authorization?.split(".").length === 3 ? send(user) : send({message:"Sign in required"},401);
    case "profiles": return send([{ id:owner, full_name:"Article Writer", details_prompted_at:"2026-01-01" }]);
    case "legal_acceptances": return send(["terms","privacy","acceptable-use"].map(slug=>({slug,version: slug==="privacy"?"2026-12-15.1":"2026-12-14.2"})));
    case "projects": return send([project]);
    case "project_members": return send([{ role:"owner", project_id:6, user_id:owner }]);
    case "books": return send([{ id:1, slug:"genesis", work_id:1, osis_code:"Gen" }]);
    case "chapters": return send([{ id:1, number:1 }]);
    case "chapter_intro_articles":
      if (req.method === "POST" || req.method === "PATCH") {
        const parts = [];
        for await (const chunk of req) parts.push(chunk);
        const body = JSON.parse(Buffer.concat(parts));
        assert.ok(body.title?.trim());
        assert.equal(typeof body.hide_title,"boolean");
        writes++;
        if(req.method==="POST"){const record={id:100+writes,...body};rows.push(record);return send([record]);}
        const record=rows.find(row=>row.id===Number(eq("id")));
        Object.assign(record,body);return send([record]);
      }
      return send(rows.filter(row=>!eq("id")||row.id===Number(eq("id"))));
    default: return send([]);
  }
});
fixture.listen(0,"127.0.0.1");
await once(fixture,"listening");
const port=process.env.DRASHX_TEST_PORT??"4568";
const base=`http://127.0.0.1:${port}`;
const server=spawn(process.execPath,["node_modules/next/dist/bin/next","start","-H","127.0.0.1","-p",port],{
  env:{...process.env,NEXT_PUBLIC_SUPABASE_URL:`http://127.0.0.1:${fixture.address().port}`,NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:"fixture",NEXT_TELEMETRY_DISABLED:"1"},
  stdio:["ignore","inherit","inherit"],
});
let browser;
try {
  let ready=false;
  for(let i=0;i<120&&!ready;i++){
    try{ready=(await fetch(base,{signal:AbortSignal.timeout(5000)})).ok;}catch{await sleep(150);}
  }
  assert.ok(ready);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args});
  const encode=value=>Buffer.from(JSON.stringify(value)).toString("base64url");
  const expires_at=Math.floor(Date.now()/1000)+3600;
  const access_token=[encode({alg:"HS256"}),encode({sub:owner,exp:expires_at}),"fixture"].join(".");
  for(const width of [390,1280]){
    const page=await browser.newPage({viewport:{width,height:870},isMobile:width<768,hasTouch:width<768});
    await page.context().addCookies([{url:base,name:"sb-127-auth-token",value:`base64-${encode({access_token,expires_at,refresh_token:"fixture",user})}`}]);
    const route=`${base}/projects/${project.slug}/commentary/genesis/1/introductions`;
    await page.goto(route+"/new");
    const heading=page.getByRole("textbox",{name:"Title",exact:true});
    const hidden=page.getByRole("checkbox",{name:"Hide title",exact:true});
    assert.equal(await hidden.isChecked(),false);
    const body=page.getByRole("textbox",{name:"Article text"});
    await body.fill("Article body, retained in every export.");
    const numbered = page.getByRole("button",{name:"Ordered list",exact:true});
    assert.equal(await page.getByRole("combobox",{name:"Ordered list style"}).count(),0);
    await numbered.press("Enter");
    await body.locator("ol > li").waitFor();
    assert.equal(await numbered.getAttribute("aria-pressed"),"true");
    const save=page.getByRole("button",{name:"Save article"});
    const count=writes;
    assert.equal(await heading.evaluate(input=>input.checkValidity()),false);
    await save.click();
    assert.equal(writes,count);
    await heading.fill("  ");
    await save.click();
    assert.equal(await heading.evaluate(input=>input.checkValidity()),false);
    assert.equal(writes,count);
    await heading.fill("Creation notes "+width);
    await heading.press("Enter");
    await page.getByRole("heading",{name:"Creation notes "+width,exact:true}).waitFor();
    assert.equal(rows.at(-1).hide_title,false);
    await page.getByRole("button",{name:"Edit article",exact:true}).click();
    assert.equal(await hidden.isChecked(),false);
    await hidden.check();
    await page.getByRole("button",{name:"Save article"}).click();
    await page.getByRole("heading",{name:"Creation notes "+width,exact:true}).waitFor();
    assert.equal(rows.at(-1).hide_title,true);
    assert.equal(rows.at(-1).title,"Creation notes "+width);
    const storedList = rows.at(-1).body_doc.content.find(node=>node.type==="orderedList");
    assert.equal(storedList.attrs.listStyle,"decimal");
    Object.assign(storedList.attrs,{listStyle:width===390?"lower-alpha":"upper-alpha", start:3});
    await page.reload();
    await page.getByRole("button",{name:"Edit article",exact:true}).click();
    assert.equal(await hidden.isChecked(),true);
    const reopenedList = body.locator("ol");
    assert.equal(await reopenedList.getAttribute("start"),"3");
    assert.equal(await reopenedList.evaluate(node=>getComputedStyle(node).listStyleType),storedList.attrs.listStyle);
    const writeCount = writes;
    await save.click();
    await page.waitForFunction(()=>!document.querySelector("[contenteditable=true]"));
    assert.equal(writes,writeCount+1);
    const resavedList = rows.at(-1).body_doc.content.find(node=>node.type==="orderedList");
    assert.equal(resavedList.attrs.start,3);
    assert.equal(resavedList.attrs.listStyle,storedList.attrs.listStyle);
    console.log(`${width}px: title visibility plus accessible numbered and preserved lettered lists passed.`);
    await page.close();
  }
} finally { await browser?.close(); server.kill(); fixture.closeAllConnections(); fixture.close(); }
