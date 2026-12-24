// Actual optimized app: no credentials or hosted data; local bundled scriptures.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import bundled from "@sparticuz/chromium";
const base=process.env.DRASHX_TEST_URL??"http://127.0.0.1:4397";
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await bundled.executablePath(),args:bundled.args,headless:true});
try {
  for(const width of [390,1280]) {
    for(const [from,to,fromPath,toPath,title] of [
      ["jarom:1","omni:1","jarom/1","omni/1","Omni 1"],
      ["genesis:1","genesis:2","genesis/1","genesis/2","Genesis 2"],
    ]) {
      const page=await browser.newPage({viewport:{width,height:850},hasTouch:width<768,isMobile:width<768,reducedMotion:"reduce",colorScheme:width===390?"dark":"light"});
      page.setDefaultTimeout(30000);
      const faults=[];page.on("pageerror",e=>faults.push(e.message));
      await page.goto(`${base}/read/${fromPath}`);
      const sticky=page.locator("[data-reader-sticky-header]");
      const headerFor=(key)=>page.locator(`[data-reader-sticky-header][data-reader-header-key="${key}"]`);
      await headerFor(from).waitFor();
      await page.waitForFunction(()=>Boolean(getComputedStyle(document.documentElement).getPropertyValue("--site-header-height")));
      assert.equal(await sticky.count(),1);
      const options=await sticky.getByRole("button",{name:"Reader options",exact:true}).elementHandle();
      const fromSection=page.locator(`[data-reader-key="${from}"]`),toSection=page.locator(`[data-reader-key="${to}"]`);
      await fromSection.locator("[data-reading-verse]").last().evaluate(el=>el.scrollIntoView({block:"end",behavior:"instant"}));
      const heading=toSection.locator("[data-reader-chapter-heading]");
      await heading.waitFor();
      assert.equal(await heading.textContent(),title);
      assert.equal(await heading.getAttribute("data-reader-heading-hidden"),null);
      const placeHeading=async(gap)=>heading.evaluate(async(el,gap)=>{
        const h=document.querySelector("[data-reader-sticky-header]");
        window.scrollBy({top:el.getBoundingClientRect().top-h.getBoundingClientRect().bottom-gap,behavior:"instant"});
        await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      },gap);
      // The upcoming chapter name is visible well before the active title changes.
      await placeHeading(96);
      await headerFor(from).waitFor();
      let bounds=await heading.evaluate(el=>{const h=document.querySelector("[data-reader-sticky-header]");return {y:el.getBoundingClientRect().top,height:el.getBoundingClientRect().height,sticky:h.getBoundingClientRect().bottom,visibility:getComputedStyle(el).visibility};});
      assert(bounds.y>=bounds.sticky+60&&bounds.y<innerHeightFor(width)&&bounds.height>=18&&bounds.visibility==="visible",JSON.stringify(bounds));
      assert.equal(new URL(page.url()).pathname,`/read/${fromPath}`);
      const pinnedBefore=await options.boundingBox();
      await placeHeading(-8);
      await headerFor(to).waitFor();await page.waitForURL(`**/read/${toPath}`);
      const pinnedAfter=await options.boundingBox();assert(pinnedBefore&&pinnedAfter&&Math.abs(pinnedBefore.x-pinnedAfter.x)<2&&Math.abs(pinnedBefore.y-pinnedAfter.y)<2);
      assert.equal(await options.evaluate(e=>e.isConnected&&e===document.querySelector('[data-reader-sticky-header] button[aria-label="Reader options"]')),true);
      await placeHeading(96);
      await headerFor(from).waitFor();await page.waitForURL(`**/read/${fromPath}`);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
      // Direct navigation and a verse-resume route select the actual opened chapter.
      await page.goto(`${base}/read/${toPath}`);await headerFor(to).waitFor();
      await page.goto(`${base}/read/${toPath}?resume=5`);await headerFor(to).waitFor();
      await page.waitForFunction(key=>{const verse=document.querySelector(`[data-reader-key="${key}"] [data-reading-verse="5"] article`),h=document.querySelector("[data-reader-sticky-header]");return verse&&h&&verse.getBoundingClientRect().top>=h.getBoundingClientRect().bottom-1&&verse.getBoundingClientRect().top<innerHeight;},to);
      assert.equal(await sticky.count(),1);assert.deepEqual(faults,[]);
      console.log(width,from,"→",to,"visible heading, exact sticky crossing in both directions, persistent controls, direct/resume PASS");
      await page.close();
    }
  }
} finally { await browser.close(); }
function innerHeightFor(){return 850;}
