import {projectNavigationGroups} from "../lib/project-navigation";
import {projectCreationHref} from "../lib/project-passage";
import assert from "node:assert/strict";
import {decodeSectionExport,sectionExportFontCoverage,sectionTranslationPrint} from "../lib/section-translation-print";
import {defaultsForExport} from "../lib/project-export-options";
import {parseSectionTarget,decodeSectionTranslation,sectionProjectCreationHref,sectionProjectHref} from "../lib/project-section-translation";
const fixture={title:"Arabic source",license:"public-domain",attribution:"Synthetic attribution",sourceUrl:"https://example.invalid",items:[
 {title:"One",trail:["One"],language:"ar",direction:"rtl",original:"العربية اختبار",translations:[{language:"en",body:"Private translation <script>"}]},
 {title:"Two",trail:["Two"],language:"ar",direction:"rtl",original:"نص ثان",translations:[]},
]};
const data=decodeSectionExport(fixture)!;assert(data);
const options=defaultsForExport("Fixture project");assert(sectionExportFontCoverage(data,options));
const html=JSON.stringify(sectionTranslationPrint(data,options));
assert.match(html,/Arabic source/);assert.match(html,/Synthetic attribution/);assert.match(html,/Private translation &lt;script&gt;/);assert(!html.includes("<script>"));
assert.match(html,/No project translation saved/);assert(html.includes('lang=\\"ar\\" dir=\\"rtl\\"'));
assert.equal(decodeSectionExport({...fixture,license:"cc-by-nd"}),null);
assert.equal(sectionExportFontCoverage({...data,items:[{...data.items[0],original:"हिन्दी"}]},options),false);
assert.deepEqual(parseSectionTarget("source","root/chapter"),{work:"source",segments:["root","chapter"]});
assert.equal(parseSectionTarget("source","root/../chapter"),null);
assert.equal(sectionProjectHref("project","source",["root","chapter"]),"/projects/project/sections/source/root/chapter");
assert.deepEqual(decodeSectionTranslation({editable:true,items:[{language:"es-mx",body:"Texto",revision:1}]}),{editable:true,items:[{language:"es-MX",body:"Texto",revision:1}]});
assert.equal(decodeSectionTranslation({editable:true,items:[{language:"en",body:"",revision:1}]}),null);
console.log("Original-only PDF data, escaped exact source/translation, font guard, target paths and missing coverage PASS.");

const sectionStart="/projects/project/sections/source/root/chapter";
for(const pathname of [sectionStart,"/projects/project"]){const reader=projectNavigationGroups({slug:"project",pathname,canPublish:true,resumeHref:sectionStart})[0].destinations.find(item=>item.id==="reader");assert.equal(reader?.href,sectionStart);assert.equal(Boolean(reader?.current),pathname===sectionStart);}

// A project that could not be saved carries the marker that brings the message into view, from a passage or from a section.
const marker=(href:string)=>new URL(href,"http://localhost").searchParams.get("saveFailed");
assert.equal(marker(projectCreationHref({error:"save",flash:true})),"1");assert.equal(marker(sectionProjectCreationHref("source",["root","chapter"],"save")),"1");
assert.equal(marker(sectionProjectCreationHref("source",["root","chapter"],"invalid")),null);assert.equal(marker(sectionProjectCreationHref("source",["root","chapter"])),null);
