import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { annotatedPassageIds } from "../lib/annotated-export-passages";
import { defaultsForExport, effectiveVerseLayout, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import { groupEnglishExport } from "../lib/project-export-numbering";
import { BookLayoutPreview } from "../app/projects/[slug]/export/book-layout-preview";
import { ExportLanguageLayout } from "../app/projects/[slug]/export/language-layout-controls";
import type { ExportData, PrintVerse, PrintNote } from "../lib/project-export-data";

const group=annotatedPassageIds([9,4,17,6,22,8,29],[
  {verse_id:9,end_verse_id:17},{verse_id:17,end_verse_id:6},
  {verse_id:22},{verse_id:29,end_verse_id:8},{verse_id:777,end_verse_id:6},
]);
assert.deepEqual([...group],[[9,9],[4,9],[17,9],[6,9],[22,22],[29,29]]);
const book={id:1,title:"Genesis",osis:"Gen",chapterCount:50,sort:1,work:1,language:"hbo"};
const note=(id:number,body:string,end?:number):PrintNote=>({id,kind:"note",title:"",lemma:null,body,commentary_footnotes:[],end_verse_id:end});
const verse=(sourceId:number,label:string,translation:string,notes:PrintNote[]=[]):PrintVerse=>({sourceId,label,original:"בְּרֵאשִׁית",translation,footnotes:[],notes,...(group.has(sourceId)?{passageGroup:group.get(sourceId)}:{})});
const verses=[verse(9,"1","PASSAGEONE {{fn:1}}",[note(1,"NOTEFIRST {{fn:2}}",17)]),verse(4,"2","PASSAGETWO"),verse(17,"3","PASSAGETHREE",[note(2,"NOTESECOND",6)]),verse(6,"4","PASSAGEFOUR"),verse(22,"5","PASSAGEFIVE",[note(3,"NOTETHIRD")]),verse(8,"6","UNANNOTATED"),verse(29,"7","PASSAGESEVEN",[note(4,"NOTELAST")])];
verses[0].footnotes=[{sort_order:1,body:"SOURCEFOOTNOTE"}];
verses[0].notes[0].commentary_footnotes=[{sort_order:2,body:"AUTHORFOOTNOTE"}];
const data:ExportData={title:"Test",notices:[],matter:[],chapters:[{book,number:1,verses}]};
const full=defaultsForExport("Test",[1]);
const options={...full,annotatedOnly:true};
assert.equal(effectiveVerseLayout(full),"study-facing");
assert.equal(effectiveVerseLayout(options),"stacked");
const saved=parseExportOptions(options,[book]);
assert(typeof saved!=="string"&&saved.annotatedOnly&&saved.verseLayout==="study-facing");
assert.equal(effectiveVerseLayout({...options,annotatedOnly:false}),"study-facing");
const sections=sectionsForPrint(data,options);
const section=sections.at(-1)!;
assert(section.inlinePassages&&!section.studyFacing&&!section.facing);
const text=section.blocks.map(block=>block.html).join("\n");
assert.equal(section.blocks.filter(block=>block.html.includes("inline-passage-start")).length,3);
assert.equal(section.blocks.filter(block=>block.html.includes("inline-passage-end")).length,3);
const markers=["PASSAGEONE","PASSAGETWO","PASSAGETHREE","PASSAGEFOUR","NOTEFIRST","NOTESECOND","PASSAGEFIVE","NOTETHIRD","PASSAGESEVEN","NOTELAST"];
for(const marker of markers)assert.equal(text.split(marker).length-1,1,marker);
for(let i=1;i<markers.length;i++)assert(text.indexOf(markers[i-1])<text.indexOf(markers[i]));
assert(!text.includes("UNANNOTATED"));
assert.match(text,/lang="he" dir="rtl"/);
assert.match(text,/Genesis 1:1–4/);
assert.deepEqual(section.blocks.flatMap(block=>block.notes),["SOURCEFOOTNOTE","AUTHORFOOTNOTE"]);
assert(sections.some(s=>s.blocks.some(b=>b.html.includes("Open Scriptures Hebrew Bible"))));
assert(sectionsForPrint(data,full).at(-1)?.studyFacing?.rows.length===7);
assert(!sectionsForPrint(data,{...options,original:false,translation:false}).at(-1)?.blocks.some(b=>b.html.includes("inline-passage")));
const onlyOriginal=sectionsForPrint(data,{...options,translation:false}).at(-1)!;
assert(onlyOriginal.blocks.some(b=>b.html.includes("בְּרֵאשִׁית"))&&!onlyOriginal.blocks.some(b=>b.html.includes("PASSAGEONE")));
const withoutSide=sectionsForPrint({title:"Side",notices:[],matter:[],chapters:[{book,number:1,verses:[{...verses[0],notes:[{...note(5,"SIDE"),kind:"sidenote"}]}]}]},{...options,sidenotes:false});
assert(!withoutSide.some(s=>s.inlinePassages));
// Joel and Malachi have numbering changes; keep a selected annotated range in
// its anchor's display chapter, without fabricating another commentary.
const mal={...book,title:"Malachi",osis:"Mal",chapterCount:3};
const shifted=[{...verse(9,"18","A",[note(6,"A note",17)]),passageGroup:9},{...verse(17,"19","B"),passageGroup:9}];
const both=groupEnglishExport([{book:mal,number:3,verses:shifted}]);
assert.equal(both.chapters.length,1);
assert.deepEqual(both.chapters[0].verses.map(v=>v.reference),["3:18","4:1"]);
assert.equal(groupEnglishExport([{book:mal,number:3,verses:shifted}],{start:4,end:4}).chapters.length,0);
const preview=renderToStaticMarkup(createElement(BookLayoutPreview,{...options,verseLayout:"stacked",appendix:true,inlinePassages:true}));
assert(preview.includes("Ruled inline quotations alternate"));
const layout=renderToStaticMarkup(createElement(ExportLanguageLayout,{original:true,translation:true,commentary:true,layout:"stacked",inlinePassages:true,onTextChange:()=>{},onLayoutChange:()=>{}}));
assert(!layout.includes("Language placement")&&layout.includes("appear together in each inline quotation"));
console.log("Inline commentary-only range union, order, RTL, footnotes, saved full-text layout and preview passed.");
