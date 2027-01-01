import {selectMenuValue} from "./select-menu-test-helper.mjs";
import {documentBySlug,documentBody} from "../lib/legal.ts";
import {reviewedAnalyticsPublication as notice,reviewedAnalyticsDisclosure as disclosure} from "../lib/analytics-policy-manifest.mjs";
const legacy=documentBySlug("privacy");
const current={...legacy,version:notice.version,publishedAt:notice.publishedAt,title:notice.title,sections:legacy.sections.map(x=>x.heading==="Cookies and analytics"?{...x,paragraphs:["A Supabase cookie is necessary to keep you signed in.",disclosure]}:x)};
const fixturePublication=[{slug:"privacy",version:notice.version,published_at:notice.publishedAt,title:notice.title,body:documentBody(current),requires_acceptance:true}];
// Uses disposable project, auth and invite fixtures with the real Next pages/actions.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { spawn } from "node:child_process";
import { once } from "node:events";
import bundled from "@sparticuz/chromium";
import { chromium } from "playwright-core";

const actors = {
  owner: "00000000-0000-4000-8000-000000000101",
  editor: "00000000-0000-4000-8000-000000000102",
  viewer: "00000000-0000-4000-8000-000000000103",
  invitee: "00000000-0000-4000-8000-000000000104",
  outsider: "00000000-0000-4000-8000-000000000105",
};
const project = { id: 1, slug: "fixture-project", title: "Fixture Project", description: "Fixture description", owner_id: actors.owner, created_at: "2026-12-13T12:00:00Z", updated_at: "2026-12-13T12:00:00Z" };
const memberships = new Map([["owner", "owner"], ["editor", "editor"], ["viewer", "viewer"]]);
const progress = {
  commentaries: 6, unresolvedReplies: 2, articleCount: 3, originalWordCount: 306,
  books: [
    { id: 1, slug: "genesis", title: "Genesis", work: "tanakh", chapter: 1, total: 100, covered: 27, translated: 13 },
    { id: 2, slug: "matthew", title: "Matthew", work: "nt", chapter: 1, total: 33, covered: 0, translated: 0, hasArticles: true },
  ],
};
let estimateFixture = "normal";
let ownerPlan = "free";
const milestoneFixture=process.argv.includes("--milestones-only");
let milestoneCount=3,milestonePublic=false,milestoneDue=["support","collaborate","share"],milestoneShare=false,milestoneSupportUrl="",milestonePrefWrites=[];

const automaticIdentityFixture=process.argv.includes("--public-identity-only");
const dashboardFixture=automaticIdentityFixture||process.argv.includes("--project-dashboard-only");
let dashboardNoUpdates=false;
const identityResaves=[];
const publicId="00000000-0000-4000-8000-000000000401";
const publicUpdate={id:"00000000-0000-4000-8000-000000000402",title:"Approved milestone",body:"The public sees only this approved update.",updated_at:"2026-12-20T12:00:00Z"};
const hiddenUpdate={id:"00000000-0000-4000-8000-000000000403",title:"Hidden newer draft",body:"Private administrative update not approved for other members.",updated_at:"2026-12-21T12:00:00Z"};
const pending = [];
let inviteScenario = "normal";
// The shape the app accepts: 64 hexadecimal characters.
const fixtureToken = id => String(id).repeat(64);
const writes = { title: 0, description: 0, invite: 0, revoke: 0 };
let badgeRow=null,badgeSchemaReady=true;let badgeWrites=0;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const encode = value => Buffer.from(JSON.stringify(value)).toString("base64url");
const exp = Math.floor(Date.now() / 1000) + 3600;
const email = actor => `${actor}@example.test`;
const token = actor => {
  const access_token = [encode({ alg: "HS256", typ: "JWT" }), encode({ sub: actors[actor], exp, actor }), "fixture"].join(".");
  return `base64-${encode({ access_token, refresh_token: "fixture", expires_at: exp, token_type: "bearer" })}`;
};

const fixture = createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  const entity = url.pathname.split("/").at(-1);
  let actor;
  try { actor = JSON.parse(Buffer.from(req.headers.authorization.split(".")[1], "base64url")).actor; } catch {}
  const role = memberships.get(actor);
  async function read() {
    const chunks = [];
    for await (const chunk of req) chunks.push(chunk);
    return JSON.parse(Buffer.concat(chunks));
  }
  function send(data, status = 200) {
    if (req.headers.accept?.includes("object") && Array.isArray(data)) data = data[0] ?? null;
    res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(data));
  }
  try {
    if (entity === "user") return send({ id: actors[actor], email: email(actor), aud: "authenticated", app_metadata: ownerPlan==="complimentary"?{drashx_pro_for_owned_projects:true}:{}, user_metadata: ownerPlan==="claimed"?{drashx_pro_for_owned_projects:true}:{}, created_at: "2026-01-01" });
    if (entity === "my_username_status"&&process.argv.includes("--compare-plans-only")) return ownerPlan==="unknown"?send({code:"XX000",message:"Fixture"},500):
      send({handle:"fixture-owner",has_claimed:false,pro:ownerPlan==="pro",can_change:true,next_change_at:null});
    if (entity === "profiles") return send([{ id: actors[actor], full_name: "Fixture collaborator", details_prompted_at: "2026-01-01", reader_prefs: null }]);
    if (entity === "legal_documents") return send(fixturePublication);
    if (entity === "legal_acceptances") return send(["terms", "privacy", "acceptable-use"].map(slug => ({ slug, version: slug === "privacy" ? notice.version : "2026-12-14.2" })));
    if (entity === "project_members") {
      if (!role) return send([]);
      return send(url.searchParams.has("user_id") ? [{ role, project_id: 1, user_id: actors[actor] }]
        : Array.from(memberships, ([member, role]) => ({ role, project_id: 1, user_id: actors[member] })));
    }
    if (entity === "studio_member_icons") return send(role === "owner" ? [{ user_id: actors.editor, initials: "ED" }] : []);
    if(milestoneFixture){
      if(entity==="my_project_due_milestones")return send(role==="owner"?milestoneDue:null);
      if(entity==="set_my_project_milestone_preference"){
        const input=await read();assert.equal(role,"owner");assert.equal(input.p_project,1);
        milestonePrefWrites.push(input);milestoneDue=[];return send(true);
      }
      if(entity==="my_project_publication"&&role==="owner")return send({enabled:true,published:milestonePublic,public_id:milestonePublic?publicId:null,revision:1,current_title:project.title,current_about:project.description,current_icon:null,current_start_date:"2026-12-13",current_collaborator_count:memberships.size,current_progress:{verses:3,commentary:milestoneCount,articles:0},published_title:milestonePublic?project.title:null,published_about:milestonePublic?project.description:null,published_icon:null,published_start_date:milestonePublic?"2026-12-13":null,published_collaborator_count:milestonePublic?1:null,published_progress:null,show_public_works:false});
      if(entity==="my_project_public_page_path")return send(milestonePublic?"/published-projects/"+publicId:null);
      if(entity==="my_project_support")return send({url:milestoneSupportUrl,revision:1,published:milestonePublic});
      if(entity==="link_share_available")return send(milestoneShare);
      if(entity==="work_publication_available")return send(false);
      if(entity==="commentaries")return send([{id:123}]);
      if(entity==="project_progress")return send({...progress,commentaries:milestoneCount,articleCount:0,books:[]});
    }
    if(dashboardFixture&&entity==="my_project_public_page_path")return send(role?"/published-projects/"+publicId:null);
    if(dashboardFixture&&entity==="my_project_community"){
      assert.equal(role,"owner");
      return send({published:true,announcements:dashboardNoUpdates?[]:[{...publicUpdate,active:true,revision:1},{...hiddenUpdate,active:false,revision:2}]});
    }
    if(dashboardFixture&&entity==="read_project_community")return send({announcements:dashboardNoUpdates?[]:[publicUpdate],can_follow:true,following:false});
    if(dashboardFixture&&entity==="link_share_available")return send(role==="owner");
    if(dashboardFixture&&entity==="work_publication_available")return send(role==="owner");
    if(dashboardFixture&&entity==="my_project_publication"){
      assert.equal(role,"owner");
      return send({enabled:true,published:true,identity_auto_sync:automaticIdentityFixture,public_id:publicId,revision:1,current_title:project.title,current_about:project.description,current_icon:{shape:"scroll",frame:"none",accent:"none",fill:"none",symbol:"scales-of-justice",letter:null},current_start_date:"2026-12-13",current_collaborator_count:3,current_progress:{verses:27,commentary:6,articles:3},published_title:project.title,published_about:project.description,published_icon:null,published_start_date:"2026-12-13",published_collaborator_count:3,published_progress:null,show_public_works:false});
    }
    if (entity === "project_progress") {
      assert.ok(role);
      if (estimateFixture === "blank") return send({...progress,articleCount:0,originalWordCount:0});
      if (estimateFixture === "old") return send({commentaries:progress.commentaries,unresolvedReplies:progress.unresolvedReplies,books:progress.books});
      return send(progress);
    }
    if(entity==="sync_my_saved_project_identity"){
      if(!automaticIdentityFixture)return send({code:"PGRST202",message:"Old fixture"},404);
      const input=await read();assert.equal(role,"owner");assert.equal(input.p_project,1);identityResaves.push(input);return send(true);
    }
    if (entity === "projects") {
      if (!role) return send([]);
      if (req.method !== "PATCH") return send([project]);
      const update = await read();
      const field = Object.keys(update)[0];
      assert.ok(role === "owner" || role === "editor");
      assert.ok(["title", "description"].includes(field));
      assert.equal(url.searchParams.get("id"), "eq.1");
      writes[field]++;
      await wait(750);
      if (update.title === "Cannot save") return send({ code: "XX000", message: "Fixture rejected the save" }, 500);
      Object.assign(project, update, { updated_at: new Date().toISOString() });
      return send([project]);
    }
    if(entity==="project_icons"){
      if(!badgeSchemaReady)return send({code:"PGRST205",message:"Synthetic older schema"},404);
      if(req.method==="GET")return send(role&&badgeRow?[badgeRow]:[]);
      if(role!=="owner")return send({code:"42501",message:"Owner required"},403);
      if(req.method==="POST"){const input=await read();assert.equal(input.project_id,1);badgeRow=input;badgeWrites++;return send([input]);}
      if(req.method==="DELETE"){const deleted=badgeRow;badgeRow=null;badgeWrites++;return send(deleted?[{project_id:deleted.project_id}]:[]);}
      return send({message:"Unsupported fixture badge action"},405);
    }
    // The page lists invites through this call; the table is only written to.
    if (entity === "my_project_email_invites") {
      if(role==="owner" && inviteScenario==="error") return send({code:"XX000",message:"Synthetic failure"},500);
      if(role==="owner" && inviteScenario==="past")return send([{id:71,email:"past@example.test",role:"viewer",access_level:"read_only",token:null,expires_at:"2026-12-25T00:00:00Z",state:"expired"}]);
      return send(role === "owner" ? pending.map(({ id, email, role, access_level, token, expires_at }) => ({ id, email, role, access_level, token, expires_at, state: "pending" })) : []);
    }
    if (entity === "project_invites") {
      assert.equal(role, "owner");
      if (req.method === "POST") {
        const input = await read();
        assert.equal(input.project_id, 1); assert.equal(input.invited_by, actors.owner);
        writes.invite++;
        await wait(750);
        if (pending.some(invite => invite.email === input.email)) return send({ code: "23505", message: "Duplicate invite" }, 409);
        const id = pending.length + 1;
        pending.push({ ...input, id, token: fixtureToken(id), expires_at: "2027-01-01T00:00:00Z" });
        return send([{ id }]);
      }
      if (req.method === "DELETE") {
        writes.revoke++;
        await wait(750);
        assert.equal(url.searchParams.get("accepted_at"), "is.null");
        assert.equal(url.searchParams.get("project_id"), "eq.1");
        const index = pending.findIndex(invite => url.searchParams.get("id") === `eq.${invite.id}`);
        return send(index < 0 ? [] : pending.splice(index, 1).map(invite => ({ id: invite.id })));
      }
      return send(pending);
    }
    if (entity === "accept_project_invite") {
      const { p_token } = await read();
      const index = pending.findIndex(invite => invite.token === p_token && invite.email === email(actor));
      if (index < 0) return send({ message: "Fixture invite not valid for this account" }, 400);
      const [accepted] = pending.splice(index, 1);
      memberships.set(actor, accepted.role);
      return send(1);
    }
    return send([]);
  } catch (error) {
    console.error(error);
    return send({ message: String(error) }, 500);
  }
});
fixture.listen(Number(process.env.DRASHX_TEST_API_PORT) || 0, "127.0.0.1");
await once(fixture, "listening");
const port = process.env.DRASHX_TEST_PORT ?? "4403";
const base = `http://127.0.0.1:${port}`;
const details = base + "/projects/fixture-project";
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", process.env.DRASHX_TEST_NEXT ?? "dev", "-H", "127.0.0.1", "-p", port], {
  env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1", NEXT_PUBLIC_SUPABASE_URL: `http://127.0.0.1:${fixture.address().port}`, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "fixture" },
  stdio: ["ignore", "inherit", "inherit"],
});
let browser;
try {
  let ready = false;
  for (let attempt = 0; attempt < 100 && !ready; attempt++) {
    try { ready = (await fetch(base + "/robots.txt", { signal: AbortSignal.timeout(5000) })).ok; }
    catch { await wait(180); }
  }
  assert.ok(ready, "Local fixture server started");
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH ?? (await bundled.executablePath()), args: bundled.args });
  const tabs = [];
  const page = async (actor, width, dark = false) => {
    const tab = await browser.newPage({ viewport: { width, height: 850 }, colorScheme: dark ? "dark" : "light", hasTouch: width < 500, isMobile: width < 500 });
    tab.setDefaultTimeout(9000);
    if (actor) await tab.context().addCookies([{ name: "sb-127-auth-token", value: token(actor), url: base }]);
    return tab;
  };
  if(milestoneFixture){
    for(const width of [320,390,768,1280]){
      memberships.clear();memberships.set("owner","owner");
      milestoneCount=3;milestonePublic=false;milestoneDue=["support","collaborate","share"];milestoneShare=false;
      const tab=await page("owner",width,width===390||width===1280);await tab.goto(details);
      let dialog=tab.getByRole("dialog",{name:"Build your project together"});
      await dialog.waitFor();assert.equal(await dialog.getByRole("button",{name:"Invite a collaborator"}).count(),1);
      assert.equal(await dialog.getByRole("button",{name:"Review public settings"}).count(),1);
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.ok(await dialog.evaluate(el=>el.scrollWidth<=el.clientWidth));
      for(const btn of await dialog.getByRole("button").all()){const box=await btn.boundingBox();assert(box&&box.height>=44);}
      if(width===320){
        await dialog.getByRole("button",{name:"Invite a collaborator"}).tap();
        await tab.waitForURL(url=>url.searchParams.get("tab")==="people");
        await tab.locator("#project-invites[open]").waitFor();
        assert.equal(writes.invite,0);
      }else if(width===390){
        await tab.keyboard.press("Escape");await dialog.waitFor({state:"hidden"});
        assert.equal(milestonePrefWrites.at(-1).p_dismiss,false);
      }else if(width===768){
        await dialog.getByRole("button",{name:"Review public settings"}).click();
        await tab.locator("#project-publication details[open]").waitFor();
        await tab.getByRole("button",{name:"Make public",exact:true}).waitFor();
        assert.equal(milestonePublic,false);
      }else{
        await dialog.getByRole("button",{name:"Don’t show again"}).click();await dialog.waitFor({state:"hidden"});
        assert.equal(milestonePrefWrites.at(-1).p_dismiss,true);
        await tab.reload();await tab.waitForTimeout(1900);assert.equal(await dialog.count(),0);
      }
      await tab.close();console.log(width,"growth milestone, responsive dismiss/action navigation PASS");
    }
    milestoneCount=30;milestonePublic=true;milestoneDue=["support","collaborate","share"];
    const support=await page("owner",390);await support.goto(details);
    const prompt=support.getByRole("dialog",{name:"Invite support for your work"});await prompt.waitFor();
    await prompt.getByRole("button",{name:"Add a support link"}).click();
    await support.waitForURL(url=>url.searchParams.get("tab")==="settings");await support.getByRole("heading",{name:"Support link"}).waitFor();
    await support.close();
    milestoneCount=29;milestoneDue=["support"];const below=await page("owner",390);await below.goto(details);await below.waitForTimeout(1900);assert.equal(await below.getByRole("dialog").count(),0);await below.close();
    milestoneCount=10;milestonePublic=false;milestoneShare=true;milestoneDue=["share"];const share=await page("owner",390);await share.goto(details);
    await share.getByRole("dialog",{name:"Share an insight"}).getByRole("button",{name:"Share commentary"}).waitFor();
    await share.getByRole("button",{name:"Not now"}).click();await share.close();
    milestoneCount=3;milestoneShare=false;milestoneDue=["collaborate"];
    const editing=await page("owner",390);await editing.goto(details);
    await editing.getByRole("button",{name:"Edit Project name",exact:true}).click();
    await editing.getByRole("textbox",{name:"Project name",exact:true}).focus();
    await editing.waitForTimeout(1800);assert.equal(await editing.getByRole("dialog").count(),0);
    await editing.close();
    const firstRun=await page("owner",390);await firstRun.goto(details+"?created=1");
    await firstRun.waitForTimeout(1800);assert.equal(await firstRun.getByRole("dialog").count(),0);await firstRun.close();
    milestoneCount=1;milestoneDue=["support","collaborate","share"];const one=await page("owner",390);await one.goto(details);
    await one.getByRole("link",{name:"Preview & export",exact:true}).waitFor();await one.waitForTimeout(1900);assert.equal(await one.getByRole("dialog").count(),0);await one.close();
    memberships.set("viewer","viewer");milestoneCount=100;const viewer=await page("viewer",390);await viewer.goto(details);await viewer.waitForTimeout(1900);assert.equal(await viewer.getByRole("dialog").count(),0);await viewer.close();
    console.log("30 commentary support threshold, 10-note share, one-note preview, viewer suppression PASS");
  } else if(automaticIdentityFixture){
    for(const [width,dark] of [[390,true],[1280,false]]){
      const tab=await page("owner",width,dark);await tab.goto(details);
      const dashboard=tab.locator("[data-project-dashboard]"),publication=dashboard.locator("#project-publication");
      await publication.waitFor();
      assert.equal(await dashboard.getByRole("link",{name:/Update public icon/}).count(),0);
      assert.equal(await publication.locator("[data-public-icon-review]").count(),0);
      assert.equal(await publication.getByRole("button",{name:"Publish icon only",exact:true}).count(),0);
      assert.equal(await publication.getByText("Review updated public details",{exact:true}).count(),0);
      const settings=publication.locator("details").filter({has:tab.locator("summary").filter({hasText:"Visibility"})});
      assert.equal(await settings.getAttribute("open"),null);
      await settings.locator("summary").first().click();
      assert.deepEqual(await settings.locator('input[name="mode"]').evaluateAll(nodes=>nodes.map(node=>node.value).sort()),["hide","options"]);
      for(const name of ["title","about","badge","startDate","collaboratorCount"])assert.equal(await settings.locator('input[name="'+name+'"]').count(),0);
      await settings.getByRole("button",{name:"Save public settings",exact:true}).waitFor();
      await tab.locator("main:visible").getByRole("button",{name:"Edit Project name",exact:true}).click();
      await tab.locator("main:visible").getByRole("button",{name:"Done editing Project name",exact:true}).click();
      await tab.locator("main:visible").getByText("Saved.",{exact:true}).waitFor();
      assert.equal(identityResaves.at(-1).p_field,"title");
      assert.equal(identityResaves.at(-1).p_expected,project.title);
      assert.equal(writes.title,0);
      await tab.close();console.log(width,dark?"dark":"light","single-save public identity, no separate review, options only and explicit same-field save PASS");
    }
    process.exitCode=0;
  } else if(dashboardFixture){
    for(const [actor,width,dark] of [["owner",320,false],["editor",390,true],["viewer",768,false],["owner",1280,true],["viewer",1280,false]]){
      const tab=await page(actor,width,dark);await tab.goto(details);
      const dashboard=tab.locator("[data-project-dashboard]");
      const identity=dashboard.getByRole("region",{name:"Project details",exact:true}),latest=dashboard.locator("[data-project-latest-update]"),work=dashboard.locator("[data-project-core-progress]"),tools=dashboard.locator("[data-project-management]");
      await identity.waitFor();await latest.waitFor();await work.getByRole("heading",{name:"Project progress"}).waitFor();if(actor==="owner")await tools.waitFor();else assert.equal(await tools.count(),0,"no empty management panel for read-only members");
      assert.equal(await dashboard.getByRole("link",{name:/^(Preview & export|Export)$/}).count(),1);
      assert.equal(await identity.getByRole("link",{name:/^(Preview & export|Export)$/}).getAttribute("href"),"/projects/fixture-project/export");
      assert.equal(await identity.getByRole("link",{name:"View public page",exact:true}).getAttribute("href"),"/published-projects/"+publicId);
      assert.equal(await latest.getByRole("heading",{name:actor==="owner"?"Hidden newer draft":"Approved milestone"}).count(),1);
      if(actor==="owner"){
        assert.equal(await latest.getByText("Hidden",{exact:true}).count(),1);
        assert.equal(await identity.getByRole("link",{name:/Update public icon/}).count(),1);
        assert.equal(await tools.locator("[data-public-icon-review]").count(),1);
        assert.equal(await tools.getByRole("link",{name:"Manage share links",exact:true}).count(),1);
        assert.equal(await tools.getByRole("link",{name:"Manage public works",exact:true}).count(),1);
        await latest.getByRole("link",{name:"Manage announcements",exact:true}).click();
        // One row each, of one height; the address shows only when it could not be copied.
        const rows=await tools.locator("summary").evaluateAll(all=>all.map(x=>Math.round(x.getBoundingClientRect().height)));assert.equal(new Set(rows).size,1,`management rows ${rows}`);
        assert.equal(await tools.getByRole("link",{name:/published-projects/}).count(),0);
        await tab.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async()=>{throw new Error("blocked");}}}));
        await tools.getByRole("button",{name:"Copy link",exact:true}).click();
        await tools.getByRole("alert").getByRole("link",{name:/published-projects/}).waitFor();
        await tab.evaluate(()=>Object.defineProperty(navigator,"clipboard",{configurable:true,value:{writeText:async text=>{window.__copied=text;}}}));
        await tools.getByRole("button",{name:"Copy link",exact:true}).click();await tab.getByText("Public link copied.").first().waitFor();
        assert((await tab.evaluate(()=>window.__copied)).endsWith("/published-projects/"+publicId));assert.equal(await tools.getByRole("link",{name:/published-projects/}).count(),0);
        const manager=tools.locator("details").filter({has:tab.locator("summary").filter({hasText:"Announcements"})});
        await manager.getByRole("button",{name:"New announcement",exact:true}).waitFor();
        await manager.locator("summary").click();
        await tab.evaluate(()=>window.scrollTo(0,0));
      }else{
        assert.equal(await dashboard.getByText("Hidden newer draft",{exact:true}).count(),0);
        assert.equal(await dashboard.getByRole("link",{name:/Update public icon/}).count(),0);
        assert.equal(await dashboard.getByRole("link",{name:"Manage announcements",exact:true}).count(),0);
        assert.equal(await dashboard.getByRole("link",{name:"Manage share links",exact:true}).count(),0);
        assert.equal(await dashboard.getByRole("button",{name:"New announcement",exact:true}).count(),0);
      }
      const [a,b,c,d]=await Promise.all([identity.boundingBox(),latest.boundingBox(),work.boundingBox(),actor==="owner"?tools.boundingBox():Promise.resolve(null)]);
      assert(a&&b&&c&&(actor!=="owner"||d));
      assert(await dashboard.evaluate(el=>{
        const items=[el.querySelector('[aria-label="Project details"]'),el.querySelector('[data-project-latest-update]'),el.querySelector('[data-project-core-progress]'),el.querySelector('[data-project-management]')];
        const present=items.filter(Boolean);return present.every((x,i)=>i===0||Boolean(present[i-1].compareDocumentPosition(x)&Node.DOCUMENT_POSITION_FOLLOWING));
      }),"DOM order follows visual/keyboard reading order");
      if(width<1024){assert(b.y>=a.y+a.height-1&&c.y>=b.y+b.height-1&&(!d||d.y>=c.y+c.height-1),"mobile visual order: identity, latest, progress, management");}
      else{assert(Math.abs(a.y-b.y)<2&&b.x>a.x+a.width-2,"desktop two-column headings");if(d)assert(Math.abs(c.y-d.y)<2&&d.x>c.x+c.width-2,"desktop management row aligns with progress");else assert(c.width>=a.width+b.width-2,"read-only progress fills the available width");}
      const latestAction=latest.getByRole("link",{name:actor==="owner"?"Manage announcements":"Read update",exact:true});
      await latestAction.focus();await tab.keyboard.press("Tab");
      assert(await work.evaluate(el=>el.contains(document.activeElement)),"keyboard tab moves from the latest update into project progress");
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(process.env.DRASHX_DASHBOARD_SHOTS)await tab.screenshot({path:process.env.DRASHX_DASHBOARD_SHOTS+`/project-dashboard-${actor}-${width}.png`,fullPage:true});
      await tab.close();
      console.log(width,dark?"dark":"light",actor,"dashboard priority, role-gated latest/update controls, public identity review and contextual actions PASS");
    }
    dashboardNoUpdates=true;
    for(const [actor,width] of [["owner",390],["owner",1280],["viewer",390],["viewer",1280]]){
      const tab=await page(actor,width,width>=1024);await tab.goto(details);
      const dashboard=tab.locator("[data-project-dashboard]"),identity=dashboard.getByRole("region",{name:"Project details",exact:true}),work=dashboard.locator("[data-project-core-progress]"),tools=dashboard.locator("[data-project-management]");
      await identity.waitFor();await work.getByRole("heading",{name:"Project progress"}).waitFor();
      if(actor==="owner")await tools.waitFor();else assert.equal(await tools.count(),0);
      assert.equal(await dashboard.locator("[data-project-latest-update]").count(),0);
      const [a,c,d]=await Promise.all([identity.boundingBox(),work.boundingBox(),actor==="owner"?tools.boundingBox():Promise.resolve(null)]);assert(a&&c&&(actor!=="owner"||d));
      if(width<1024)assert(c.y>=a.y+a.height-1&&(!d||d.y>=c.y+c.height-1),"no empty latest-update card on mobile");
      else if(d)assert(Math.abs(a.y-d.y)<2&&d.x>a.x+a.width-2,"when no update management begins at the top of the desktop side column");
      else {const area=await dashboard.boundingBox();assert(area&&a.width>=area.width-2&&c.width>=area.width-2,"empty read-only dashboard uses full available width");}
      assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await tab.close();
      console.log(width,actor,"no-update dashboard has no empty card or delayed management PASS");
    }
    for(const width of [320,1280]){
      const tab=await page("owner",width,false);await tab.goto(details.split("?")[0]+"?tab=people");
      await tab.getByText("Invite collaborators",{exact:true}).waitFor();
      const waiting=tab.getByRole("heading",{name:/^Pending invites/});assert.equal(await waiting.count(),0,"no card while nothing waits");
      await tab.getByText("Invite collaborators",{exact:true}).click();await tab.getByLabel("Email",{exact:true}).fill("spare@example.test");await tab.getByRole("button",{name:"Create link",exact:true}).click();
      await tab.getByRole("heading",{name:"Pending invites (1)"}).waitFor();await tab.getByRole("button",{name:"Copy invite link for spare@example.test"}).waitFor();
      await tab.getByRole("button",{name:"Revoke invite for spare@example.test"}).click();await waiting.waitFor({state:"detached"});await tab.locator("[data-action-toast]").getByText("Invite revoked.").waitFor();
      writes.invite--;writes.revoke--;
      await tab.close();console.log(width,"people tab: invitation card appears with an invite and leaves with it PASS");
    }
    dashboardNoUpdates=false;
    // Force RTL in the actual rendered browser layout; the application UI itself remains English.
    for(const width of [390,1280]){
      const tab=await page("owner",width,width===1280);const faults=[];tab.on("pageerror",e=>faults.push(e.message));
      await tab.goto(details);
      const dashboard=tab.locator("[data-project-dashboard]"),identity=dashboard.getByRole("region",{name:"Project details",exact:true}),latest=dashboard.locator("[data-project-latest-update]"),work=dashboard.locator("[data-project-core-progress]"),management=dashboard.locator("[data-project-management]");
      await management.waitFor();await work.getByRole("heading",{name:"Project progress"}).waitFor();
      await tab.evaluate(()=>document.documentElement.dir="rtl");
      const [a,b,c,d]=await Promise.all([identity.boundingBox(),latest.boundingBox(),work.boundingBox(),management.boundingBox()]);
      assert(a&&b&&c&&d);
      if(width<1024)assert(b.y>=a.y+a.height-1&&c.y>=b.y+b.height-1&&d.y>=c.y+c.height-1);
      else assert(Math.abs(a.y-b.y)<2&&b.x+b.width<=a.x+2&&Math.abs(c.y-d.y)<2&&d.x+d.width<=c.x+2);
      const action=latest.getByRole("link",{name:"Manage announcements",exact:true});
      await action.focus();await tab.keyboard.press("Tab");assert(await work.evaluate(e=>e.contains(document.activeElement)));
      await action.click();await management.getByRole("button",{name:"New announcement",exact:true}).waitFor();
      assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      assert.deepEqual(faults,[]);await tab.close();console.log(width,"RTL layout, keyboard and disclosure PASS");
    }
    // Hiding empty cards must not hide previous invitations or actionable load errors.
    for(const scenario of ["past","error"]){
      inviteScenario=scenario;
      for(const width of [390,1280]){
        const tab=await page("owner",width,true);await tab.goto(details+"?tab=people");
        await tab.getByRole("heading",{name:/Pending invites/}).waitFor();
        if(scenario==="past"){
          await tab.getByText("Previous invitations",{exact:true}).click();
          await tab.getByText("past@example.test · Expired",{exact:true}).waitFor();
          assert.equal(await tab.getByRole("button",{name:"Remove expired invite for past@example.test"}).count(),1);
        }else{
          const alert=tab.getByRole("alert").filter({hasText:"Pending invites could not be loaded."});
          await alert.waitFor();assert(await alert.getByRole("button",{name:"Try again"}).isVisible());
        }
        assert(await tab.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await tab.close();console.log(width,scenario,"invitation card preserved PASS");
      }
    }
    inviteScenario="normal";
    assert.deepEqual(writes,{title:0,description:0,invite:0,revoke:0});
    process.exitCode=0;
  } else if (process.argv.includes("--project-nav-only")) {
    for (const width of [390, 768, 1280]) {
      const tab = await page("owner", width, width >= 1280);
      await tab.goto(details);
      const control = width>=1280?tab.locator('[data-project-navigation="wide"] button[data-expand-collapse="edge"]'):tab.getByRole("button",{name:"More",exact:true});
      const nav = tab.getByRole("navigation",{name:"Workspace navigation"});await nav.waitFor();await control.waitFor();
      const utility=width<1280?tab.getByRole("navigation",{name:"More navigation"}):nav;
      if(width<1280){const hit=await control.boundingBox();assert(hit&&hit.height>=44);await control.click();await utility.waitFor();}
      assert.equal(await utility.getByRole("link",{name:/^(Preview & export|Export)$/}).count(),0);
      assert.equal(await utility.getByRole("link",{name:"Profile",exact:true}).getAttribute("href"),"/profile/view");
      if(width<1280)await tab.getByRole("button",{name:"Close navigation"}).click();
      await tab.getByRole("button",{name:/^Project menu, current:/}).filter({visible:true}).waitFor();
      assert.equal(await nav.getByRole("link",{name:"People",exact:true}).count(),0);
      const library=nav.getByRole("link",{name:"Resources",exact:true});assert.equal(await library.getAttribute("href"),"/research/resources");
      await library.click();const choices=tab.getByRole("list",{name:"Study tools"});await choices.waitFor();assert.equal(await choices.getByRole("link",{name:"Books",exact:true}).getAttribute("href"),"/browse");assert.equal(await choices.getByRole("link",{name:/Two passages/}).getAttribute("href"),"/research/panels");assert.equal(await choices.getByText("Notebook",{exact:true}).count(),0);
      await tab.goto(details);await nav.waitFor();
      assert.ok(await tab.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
      if(width>=1280){await nav.getByRole("link",{name:"Profile",exact:true}).focus();await tab.keyboard.press("Escape");assert.equal(await nav.getByRole("listitem").count(),4);assert(await nav.getByRole("link",{name:"Settings",exact:true}).isVisible());assert.equal(await control.getAttribute("aria-expanded"),"false");assert.equal(await control.evaluate(e=>e===document.activeElement),true);await control.click();}
      else {await control.click();await utility.waitFor();await tab.keyboard.press("Escape");await utility.waitFor({state:"hidden"});await tab.waitForFunction(()=>document.activeElement?.textContent.trim()==="More");}
      await tab.getByRole("button",{name:/^Project menu, current:/}).filter({visible:true}).click();await tab.getByRole("dialog",{name:"Projects",exact:true}).getByRole("link",{name:"Manage projects",exact:true}).click();
      await tab.waitForURL(url=>url.pathname==="/projects");
      await tab.goto(details);
      await tab.getByRole("navigation",{name:"Project details sections"}).getByRole("link",{name:"People"}).click();
      await tab.waitForFunction(()=>new URLSearchParams(location.search).get("tab")==="people");
      const header=tab.getByRole("navigation",{name:"Top navigation"});
      assert.equal(await tab.getByRole("navigation",{name:"Workspace destinations"}).count(),0);
      assert.equal(await tab.getByRole("navigation",{name:"Mobile navigation"}).count(),0);
      assert.equal(await header.getByRole("link",{name:"Browse scripture library",exact:true}).count(),0);
      assert.equal(await header.getByRole("button",{name:/^Account menu/}).count(),0);
      assert.equal(await header.getByRole("button",{name:"Page options",exact:true}).count(),0);
      assert.equal(await header.getByRole("button",{name:"Browse books",exact:true}).count(),0);
      await tab.goto(base+"/projects");
      const workspace=tab.getByRole("navigation",{name:"Workspace navigation"}).filter({visible:true});
      await workspace.waitFor();
      await tab.getByRole("button",{name:/^Project menu, current:/}).filter({visible:true}).waitFor();
      assert.match(await workspace.getByRole("link",{name:"Editor",exact:true}).getAttribute("href"),/^\/projects\/fixture-project\/commentary\//);
      const scope=createHash("sha256").update(actors.owner).digest("hex").slice(0,16);
      await tab.context().addCookies([{name:`dx-project-${scope}`,value:"fixture-project~matthew~1~3",url:base}]);
      await tab.reload();await workspace.waitFor();
      await workspace.getByRole("link",{name:"Editor",exact:true}).press("Enter");
      await tab.waitForURL(url=>url.pathname==="/projects/fixture-project/commentary/matthew/1"&&url.searchParams.get("v")==="3");
      await tab.goto(details+"#project-people");
      await tab.waitForFunction(()=>new URLSearchParams(location.search).get("tab")==="people"&&location.hash==="#project-people");
      await tab.getByRole("heading",{name:"People",exact:true}).waitFor();
      await tab.close();
    }
    const viewerTab = await page("viewer", 1280);
    await viewerTab.goto(details);
    const viewerNav = viewerTab.getByRole("navigation",{name:"Workspace navigation"});
    await viewerNav.waitFor();
    await viewerNav.getByRole("link",{name:"Resources",exact:true}).click();const viewerLibrary=viewerTab.getByRole("list",{name:"Study tools"});await viewerLibrary.waitFor();
    assert.equal(await viewerLibrary.getByRole("link",{name:"Books",exact:true}).getAttribute("href"),"/browse");assert.equal(await viewerLibrary.getByText("Notebook",{exact:true}).count(),0);
    console.log("Verified mobile, tablet and desktop navigation, disabled roadmap entries, project access, mobile export link and keyboard dismissal.");
  } else if (process.argv.includes("--redirect-errors")) {
    // A form that comes back with an error shows one message: inline, in view and focused, once (#432).
    const home = new URL(details).origin;
    await Promise.all([320, 390, 768, 1280].map(async width => {
      const tab = await page("owner", width, width === 390 || width === 1280);
      for (const [address, marker, message] of [
        [details + "?tab=people&error=member-save&memberFailed=1#project-people", "memberFailed", "Could not change this collaborator’s access. Refresh and try again."],
        [details + "?tab=people&inviteError=duplicate&inviteFailed=1#project-invites", "inviteFailed", null],
        [details + "?error=forbidden&saveFailed=1", "saveFailed", "You do not have edit access for that change."],
        [home + "/projects/new?error=save&saveFailed=1", "saveFailed", "The project could not be saved. Try again."],
        [home + "/settings?password=mismatch&accountSaveFailed=1", "accountSaveFailed", "The new passwords don’t match."],
      ]) {
        if ((await tab.goto(address)).status() === 404) throw new Error("missing page " + address);
        await tab.waitForFunction(name => !new URLSearchParams(location.search).has(name), marker);
        const notice = tab.locator("main:visible [role=alert]").filter({ visible: true });
        if (message) await notice.getByText(message, { exact: false }).waitFor();
        assert.equal(await notice.count(), 1, "one message at " + address); assert.equal(await tab.locator("[data-action-toast]").count(), 0, "no second copy at " + address);
        assert(await notice.evaluate(node => node.parentElement === document.activeElement), "the message has focus at " + address);
        const box = await notice.boundingBox(); assert(box.y >= 0 && box.y + box.height <= tab.viewportSize().height, "the message is in view at " + address);
        if (process.env.DRASHX_SHOTS && marker === "inviteFailed") await tab.screenshot({ path: `${process.env.DRASHX_SHOTS}/redirect-${width}.png` });
        assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      await tab.goto(home + "/projects/new?error=invalid");
      const name=tab.getByLabel("Project name",{exact:true});
      await name.waitFor(); assert.equal(await name.getAttribute("aria-invalid"),"true");
      const errorId=await name.getAttribute("aria-describedby");
      assert(errorId); const errorLine=tab.locator("main:visible [role=alert]").filter({visible:true});
      assert.equal(await errorLine.count(),1); assert.equal(await errorLine.getAttribute("id"),errorId);
      assert.match(await errorLine.innerText(),/Enter a project name\./u);
      await tab.close(); console.log(width, "one inline message per failed form, in view and focused; project name invalid field PASS");
    }));
    process.exitCode = 0;
  } else if (process.argv.includes("--compare-plans-only")) {
    // #230: the comparison link waits for a first collaborator and never reaches someone who has Pro.
    await Promise.all([320, 390, 768, 1280].map(async width => {
      const tab = await page("owner", width, width === 320 || width === 1280); tabs.push(tab);
    }));
    const everyone = [...memberships];
    for (const [plan, team, actor, shown] of [["free", everyone, "owner", true], ["claimed", everyone, "owner", true], ["free", [["owner", "owner"]], "owner", false],
      ["pro", everyone, "owner", false], ["complimentary", everyone, "owner", false], ["unknown", everyone, "owner", false], ["free", everyone, "editor", false]]) {
      ownerPlan = plan; memberships.clear(); for (const [name, role] of team) memberships.set(name, role);
      for (const tab of actor === "owner" ? tabs : [await page(actor, 390)]) {
        await tab.goto("about:blank"); await tab.goto(details + "?tab=people&openInvite=1#project-invites"); await tab.locator("main:visible #project-people").waitFor(); await wait(700);
        const main = tab.locator("main:visible"), link = main.getByRole("link", { name: "Compare Free and Pro" });
        assert.equal(await link.count(), shown ? 1 : 0, `${plan} ${team.length} ${actor}`);
        assert.equal(await main.locator("#project-invites").count(), actor === "owner" ? 1 : 0);
        if (actor === "owner") assert(await main.getByRole("button", { name: "Create link" }).isEnabled(), "invitations stay available");
        if (shown) { assert.equal(await link.getAttribute("href"), "/pricing"); assert((await link.boundingBox()).height >= 44); }
        assert(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (process.env.DRASHX_SHOTS && plan === "free" && shown) { await link.scrollIntoViewIfNeeded(); await tab.screenshot({ path: `${process.env.DRASHX_SHOTS}/compare-${tab.viewportSize().width}.png` }); }
      }
      console.log(plan, team.length > 1 ? "with collaborators" : "alone", actor, shown ? "link shown" : "no link", "PASS");
    }
  } else if (process.argv.includes("--page-estimate-only")) {
    const phone = await page("owner", 390);
    await phone.goto(details);
    await phone.getByRole("heading", {name:"Project progress"}).waitFor({timeout:10000}).catch(error => {console.error("Estimate fixture route:",new URL(phone.url()).pathname); throw error;});
    const grid = phone.locator("section[aria-labelledby=project-progress] dl");
    const read = (label) => grid.locator("div").filter({has:phone.getByText(label, {exact:true})}).locator("dd").first().innerText();
    assert.equal(await read("Articles"),"3");
    assert.equal(await read("Estimated pages"),"~2");
    const help = phone.locator("summary").filter({has:phone.getByText("How estimated pages are calculated", {exact:true})});
    await help.evaluate(summary => summary.scrollIntoView({block:"center", behavior:"instant"}));
    await phone.waitForFunction(() => {
      const summary = [...document.querySelectorAll("summary")].find(el => el.textContent?.includes("How estimated pages are calculated"));
      const rect = summary?.getBoundingClientRect();
      return history.state?.__NA && rect && Object.keys(summary).some(key=>key.startsWith("__reactFiber")) && summary.contains(document.elementFromPoint(rect.x+rect.width/2,rect.y+rect.height/2));
    });
    await phone.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await help.tap();
    await phone.getByText(/A 6 × 10-inch book/).waitFor();
    const hit = await help.boundingBox();
    assert(hit && hit.width >= 44 && hit.height >= 44);
    assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await phone.close();

    const desktop = await page("viewer", 1280, true);
    await desktop.goto(details);
    const keyHelp = desktop.getByText("How estimated pages are calculated", {exact:true}).locator("..");
    await keyHelp.focus();
    await desktop.keyboard.press("Enter");
    await desktop.getByText(/A 6 × 10-inch book/).waitFor();
    assert.ok(await desktop.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    const stats = desktop.locator("section[aria-labelledby=project-progress] dl");
    const desktopRead = (label) => stats.locator("div").filter({has:desktop.getByText(label, {exact:true})}).locator("dd").first().innerText();
    estimateFixture="blank";
    await desktop.reload();
    assert.equal(await desktopRead("Articles"),"0");
    assert.equal(await desktopRead("Estimated pages"),"0");
    estimateFixture="old";
    await desktop.reload();
    assert.equal(await desktopRead("Articles"),"Unavailable");
    assert.equal(await desktopRead("Estimated pages"),"Unavailable");
    assert.equal(await keyHelp.count(),0);
    console.log("Project estimate passed on the real phone and desktop pages, including touch, keyboard, blank and older database responses.");
  } else {
  const toast = (tab, text) => tab.locator("[data-action-toast]").filter({ hasText: text });
  const submit = async (tab, label, busy) => {
    await tab.getByRole("button", { name: label, exact: true }).click();
    const control = tab.getByRole("button", { name: busy, exact: true });
    await control.waitFor({ timeout: 3000 });
    assert.ok(await control.isDisabled());
    assert.equal(await control.getAttribute("aria-busy"), "true");
    await control.evaluate(el => el.click());
  };
  const book = (tab, slug) => tab.locator(`a[href="/projects/fixture-project/commentary/${slug}/1"]`).filter({ hasText: "verses" });
  const phone = await page("owner", 390);
  await phone.addInitScript(() => Object.defineProperty(navigator, "clipboard", {
    value: { writeText: async value => { if (value.endsWith("-2")) throw new Error("Clipboard unavailable"); window.fixtureClipboard = value; } },
  }));
  await phone.goto(details);
  await phone.getByRole("heading", { name: "Project progress" }).waitFor();
  assert.match(await phone.locator("section[aria-labelledby=project-progress] dl").innerText(), /Articles\s+3\s+Estimated pages\s+~2/);
  await phone.getByText("Book coverage", { exact: true }).tap();
  assert.match(await book(phone, "genesis").innerText(), /27% commentary\s+13% translation/);
  assert.match(await book(phone, "matthew").innerText(), /0% commentary\s+0% translation/);
  assert.ok(await phone.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
  const phoneSections = phone.getByRole("navigation", { name: "Project details sections" });
  assert.equal(await phoneSections.getByRole("link", { name: "Details" }).getAttribute("aria-current"), "page");
  assert.equal(await phone.getByRole("region", { name: "People", exact: true }).count(), 0);
  await phoneSections.getByRole("link", { name: "People" }).tap();
  const people = phone.getByRole("region", { name: "People", exact: true });
  await people.waitFor();
  assert.equal(await phone.getByRole("heading", { name: "Project progress" }).count(), 0);
  const member = people.locator("summary").filter({ hasText: "ED" });
  assert.ok(await member.isVisible());
  assert.equal(await people.getByRole("button", { name: "Save access" }).count(), 0);
  await member.tap();
  await people.getByRole("button", { name: "Save access" }).waitFor();
  await member.tap();
  await phoneSections.getByRole("link", { name: "Details" }).tap();
  await phone.getByRole("heading", { name: "Project progress" }).waitFor();
  const mobileProjectNav = phone.getByRole("navigation", { name: "Workspace navigation" });
  await mobileProjectNav.waitFor();
  await mobileProjectNav.getByRole("button",{name:"Profile",exact:true}).tap();
  const profileNav=phone.getByRole("navigation",{name:"Profile navigation"});await profileNav.waitFor();
  assert.equal(await profileNav.getByRole("link", { name: "Export" }).count(), 0);
  await phone.getByRole("button",{name:"Close navigation"}).tap();
  assert.equal(await phone.getByRole("main").getByRole("link", { name: "Open editor", exact: true }).count(),0);
  assert.equal(await phone.getByRole("link", { name: "Editor", exact: true }).filter({visible:true}).first().getAttribute("href"), "/projects/fixture-project/commentary/genesis/1");
  assert.equal(await phone.getByRole("main").getByRole("link", { name:/^(Preview & export|Export)$/ }).getAttribute("href"), "/projects/fixture-project/export");
  assert.ok(await phone.getByLabel("Project name", { exact: true }).isHidden());
  await phone.getByRole("button",{name:"Edit Project name",exact:true}).tap();
  await phone.getByRole("textbox",{name:"Project name",exact:true}).fill("Cannot save");
  await phone.getByRole("button",{name:"Done editing Project name",exact:true}).tap();
  await phone.getByRole("alert").filter({hasText:"The change could not be saved. Try again."}).waitFor();
  assert.equal(await phone.getByRole("textbox",{name:"Project name",exact:true}).inputValue(),"Cannot save");
  await phone.getByRole("textbox",{name:"Project name",exact:true}).fill("Updated Project");
  await phone.getByRole("button",{name:"Done editing Project name",exact:true}).tap();
  await phone.getByRole("status").filter({hasText:"Saved."}).waitFor();
  assert.equal(new URL(phone.url()).pathname, "/projects/fixture-project");
  await phone.reload();
  await phone.getByRole("main").getByText("Updated Project",{exact:true}).first().waitFor();
  await phone.getByRole("button",{name:"Project menu, current: Updated Project",exact:true}).filter({visible:true}).tap();await phone.getByRole("dialog",{name:"Projects",exact:true}).locator("[data-current-project]").getByText("Updated Project",{exact:true}).waitFor();await phone.keyboard.press("Escape");
  await phoneSections.getByRole("link", { name: "People" }).tap();
  await phone.getByText("Invite collaborators", { exact: true }).tap();
  const invite = async address => {
    await phone.getByLabel("Email", { exact: true }).fill(address);
    await selectMenuValue(phone.getByRole("combobox", { name: "Access level", exact: true }),"full_editor");
    await submit(phone, "Create link", "Creating link…");
  };
  await invite(email("invitee"));
  await toast(phone, "Invitation link ready.").waitFor();
  assert.ok(!phone.url().includes(fixtureToken(1)));
  await phone.getByRole("button", { name: "Copy invite link for invitee@example.test" }).tap();
  await toast(phone, "Invite link copied.").waitFor();
  const firstLink = await phone.evaluate(() => window.fixtureClipboard);
  assert.equal(firstLink, base + "/invite/"+fixtureToken(1));
  await invite(email("invitee"));
  await phone.getByRole("alert").filter({hasText:"already has a pending invite"}).waitFor();
  await invite("spare@example.test");
  await phone.getByRole("button", { name: "Copy invite link for spare@example.test" }).tap();
  await toast(phone, "Invite link copied.").waitFor();
  assert.equal(await phone.evaluate(() => window.fixtureClipboard), base + "/invite/"+fixtureToken(2));
  await submit(phone, "Revoke invite for spare@example.test", "Revoking invite…");
  await toast(phone, "Invite revoked.").waitFor();
  assert.equal(new URL(phone.url()).searchParams.get("tab"), "people");
  await phone.reload();
  await phone.getByRole("region", { name: "People" }).waitFor();
  assert.equal(await phone.getByRole("button", { name: "Revoke invite for spare@example.test" }).count(), 0);
  const guest = await page(null, 390);
  await guest.goto(firstLink);
  assert.equal(await guest.getByRole("main").getByRole("link", { name: "Log in", exact: true }).getAttribute("href"), "/login?next=%2Finvite%2F"+fixtureToken(1));
  await guest.goto(details);
  await guest.waitForURL(url => url.pathname === "/login");
  const outsider = await page("outsider", 390);
  await outsider.goto(details);
  await outsider.getByRole("heading", { name: "Page not found", exact: true }).waitFor();
  assert.equal(await outsider.getByRole("heading", { name: "Project progress" }).count(), 0);
  const invitee = await page("invitee", 1280, true);
  await invitee.goto(firstLink);
  await invitee.waitForURL(details);
  await invitee.getByRole("main").getByText("Updated Project",{exact:true}).first().waitFor();
  assert.ok(await invitee.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  assert.ok(await invitee.getByLabel("Project name", { exact: true }).isHidden());
  const sectionToggle=invitee.getByRole("button",{name:"Edit About",exact:true});
  await sectionToggle.focus();
  await sectionToggle.press("Enter");
  await invitee.getByRole("textbox",{name:"About",exact:true}).waitFor();
  assert.equal(await invitee.getByText("Invite collaborators", { exact: true }).count(), 0);
  await invitee.getByRole("textbox",{name:"About",exact:true}).fill("Updated description");
  await invitee.getByRole("button",{name:"Done editing About",exact:true}).click();
  await invitee.getByRole("status").filter({hasText:"Saved."}).waitFor();
  const narrow = await page("owner", 320);
  await narrow.goto(details);
  const narrowSettings = narrow.getByRole("navigation", { name: "Project details sections" }).getByRole("link", {name: "Settings", exact: true });
  await narrowSettings.tap();
  await narrow.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  assert.equal(new URL(narrow.url()).searchParams.get("tab"), "settings");
  for (const label of ["Revision history", "Transfer ownership", "Delete project"]) {
    assert.equal(await narrow.getByText(label, { exact: true }).count(), 0, "No controls that cannot be used");
  }
  assert.ok(await narrow.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await narrow.goto(details + "?tab=people#project-people");
  await narrow.getByRole("heading", { name: "People", exact: true }).waitFor();
  await narrow.close();
  const viewer = await page("viewer", 1280, true);
  await viewer.goto(details);
  await viewer.getByRole("heading", { name: "Project progress" }).waitFor();
  const viewerSettings = viewer.getByRole("navigation", { name: "Project details sections" }).getByRole("link", { name: "Settings", exact: true });
  await viewerSettings.press("Enter");
  await viewer.getByRole("heading", { name: "Settings", exact: true }).waitFor();
  assert.equal(await viewer.getByText("Revision history", { exact: true }).count(), 0);
  assert.equal(await viewer.getByText("Transfer ownership", { exact: true }).count(), 0);
  assert.equal(await viewer.getByText("Delete project", { exact: true }).count(), 0);
  assert.equal(await viewer.getByLabel("Project name", { exact: true }).count(), 0);
  assert.equal(await viewer.getByRole("combobox", { name: "Verse numbering", exact: true }).count(), 0);
  assert.equal(await viewer.getByText("Invite collaborators", { exact: true }).count(), 0);
  assert.equal(await viewer.getByRole("button", { name: "Save description", exact: true }).count(), 0);
  assert.deepEqual(writes, { title: 2, description: 1, invite: 3, revoke: 1 });
  console.log("Project Details, progress, no duplicate saves, access checks, and the mobile invite lifecycle passed at 390px and 1280px.");
  }
} finally {
  await browser?.close();
  next.kill();
  fixture.closeAllConnections();
  fixture.close();
}
