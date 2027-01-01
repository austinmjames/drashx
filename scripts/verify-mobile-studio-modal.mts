import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import ts from "typescript";
import type { bindMobileStudioModal } from "../app/components/mobile-studio-modal";

const source = readFileSync("app/globals.css","utf8");
const from = source.indexOf("@media (width < 768px) {\n  html[data-studio-reader-locked]");
assert.ok(from >= 0);
const css = source.slice(from, source.indexOf("/* The phone panel", from));
const browser = await chromium.launch({executablePath: process.env.CHROMIUM_PATH ?? "/usr/bin/chromium",args:["--no-sandbox"]});
try {
  const page=await browser.newPage({viewport:{width:390,height:750}, isMobile:true, hasTouch:true});
  await page.setContent(`<meta name="viewport" content="width=device-width, initial-scale=1">
    <style>${css}body{margin:0} article{height:2500px} dialog{position:fixed;left:0;right:0;width:100%;max-width:100%;max-height:none;margin:0;padding:0;border:0;overflow:auto;overscroll-behavior:contain;background:#eef} textarea{margin-top:900px}</style>
    <article>Reader</article><dialog class="studio-commentary-sheet"><button>Back</button><div><textarea aria-label="Comment"></textarea></div><button>Save</button></dialog>`);
  // Run the production binding against a simulated visual viewport. Chromium's
  // mobile emulation does not summon the iPhone keyboard.
  const helper=readFileSync("app/components/mobile-studio-modal.ts","utf8").replace("export type","type").replace("export function","function");
  const js=ts.transpileModule(helper,{compilerOptions:{target:ts.ScriptTarget.ES2022}}).outputText;
  await page.addScriptTag({content:js+"\nwindow.__name = value => value;\nwindow.bindStudio = bindMobileStudioModal;"});
  const result = await page.evaluate(() => {
    const dialog=document.querySelector("dialog")!;
    const keyboard = Object.assign(new EventTarget(), {height:750, offsetTop:0, scale:1});
    Object.defineProperty(window,"visualViewport",{configurable:true,value:keyboard});
    const bind=(window as unknown as {bindStudio:typeof bindMobileStudioModal}).bindStudio;
    window.scrollTo(0,384);
    const anchor={url:location.href,x:scrollX,y:scrollY};
    dialog.showModal();
    const sheet = bind(dialog,anchor);
    const initial=dialog.getBoundingClientRect().height;
    keyboard.height=380;
    keyboard.offsetTop=34;
    keyboard.dispatchEvent(new Event("resize"));
    const visible = dialog.getBoundingClientRect();
    dialog.querySelector("textarea")!.focus();
    dialog.scrollTop=960;
    const editorScroll=dialog.scrollTop;
    const readerTop=document.querySelector("article")!.getBoundingClientRect().top;
    window.scrollTo(0,550);
    const readerStill = readerTop === document.querySelector("article")!.getBoundingClientRect().top;
    keyboard.scale=1.5;
    keyboard.dispatchEvent(new Event("scroll"));
    const pinchOwnsViewport = dialog.style.getPropertyValue("--studio-sheet-height") === "";
    dialog.close();
    sheet.release();
    sheet.release();
    keyboard.height=270;
    keyboard.dispatchEvent(new Event("resize"));
    // Half open: the reader scrolls. What the code moves is put back; where the person went is kept, also through the whole sheet.
    const restored=scrollY;
    const article=document.querySelector("article")!,top=()=>Math.round(-article.getBoundingClientRect().top),root=document.documentElement,places:number[]=[];
    keyboard.scale=1;window.scrollTo(0,384);
    const moved=bind(dialog,anchor);moved.move(40);places.push(top());moved.hold(false);places.push(top());moved.move(10);places.push(top());const kept=moved.release();places.push(top());
    const own=bind(dialog,anchor);own.hold(false);window.scrollTo(0,900);own.move(50);places.push(top());own.hold(true);places.push(top());const locked=root.hasAttribute("data-studio-reader-locked");window.scrollTo(0,0);own.hold(false);places.push(top());own.hold(true);const went=own.release();places.push(top());
    return {places, kept, went, locked, initial, visibleHeight:visible.height, visibleTop:visible.top, editorScrolled: editorScroll > 0, readerTop, readerStill, anchor:anchor.y, restored, pinchOwnsViewport,
      cssRemoved: dialog.style.length === 0 && !document.documentElement.hasAttribute("data-studio-reader-locked")};
  });
  assert.deepEqual(result,{places:[424,424,434,384,900,900,900,900],kept:false,went:true,locked:true,initial:750,visibleHeight:380,visibleTop:34,editorScrolled:true,readerTop:-384,readerStill:true,anchor:384,restored:384,pinchOwnsViewport:true,cssRemoved:true});
  console.log("Mobile commentary sheet tracks the keyboard, freezes the reader under it, lets it scroll above, scrolls inside, and restores the reader on close.");
} finally { await browser.close(); }
