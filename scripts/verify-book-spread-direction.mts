import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {chromium} from "playwright-core";
import bundled from "@sparticuz/chromium";
import {BookLayoutPreview} from "../app/projects/[slug]/export/book-layout-preview";
const css=readdirSync(".next/static/chunks").filter(name=>name.endsWith(".css")).map(name=>readFileSync(".next/static/chunks/"+name,"utf8")).join("\n");
assert(css.includes(".grid-cols-2"),"run an optimized build first");
const preview=renderToStaticMarkup(createElement(BookLayoutPreview,{original:true,translation:true,commentary:true,front:true,back:true,appendix:false,sidenotes:false,commentaryColumns:2,footnoteColumns:2,verseLayout:"study-facing",originalDirection:"rtl"}));
const browser=await chromium.launch({executablePath:await bundled.executablePath(),args:bundled.args});
try{
 for(const width of [320,390,768,1280]){
  const page=await browser.newPage({viewport:{width,height:830}});
  await page.route("**/*",r=>r.abort());
  for(const dir of ["ltr","rtl"]){
   await page.setContent(`<!doctype html><html dir="${dir}"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><main>${preview}</main></html>`);
   const translation=page.getByText("Translation",{exact:true}),original=page.getByText("Original",{exact:true});
   const a=await translation.boundingBox(),b=await original.boundingBox();
   assert(a&&b&&a.x+a.width<=b.x+1,`${width} ${dir}: translation must physically remain on left`);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
  }
  await page.close();
 }
 console.log("Study preview: actual shared component/CSS, fixed physical translation-left/original-right order in RTL/LTR at four widths.");
}finally{await browser.close();}
