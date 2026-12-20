import assert from "node:assert/strict";
import { collectArticleTargets, filterExportArticles } from "../lib/export-article-selection";
import { defaultsForExport, hasPrintableChapter, parseExportOptions } from "../lib/project-export-options";
import { sectionsForPrint } from "../lib/project-export-content";
import type { ExportData } from "../lib/project-export-data";

const target = (articleId: unknown) => ({type:"articleReference",attrs:{articleId,label:"Open article"}});
const targets = new Set<number>();
collectArticleTargets({type:"doc",content:[{type:"paragraph",content:[target(1),target(1),target(-1),target("2"),target(22)]}]},targets);
assert.deepEqual(targets,new Set([1,22]));
const sample = [{key:"article:1",title:"Temple",scope:"Matthew",referenced:true},{key:"article:2",title:"Calendar",scope:"Project",referenced:false}];
assert.deepEqual(filterExportArticles(sample,"referenced"),[sample[0]]);
assert.deepEqual(filterExportArticles(sample,"not-referenced"),[sample[1]]);
assert.deepEqual(filterExportArticles(sample,"all","thew"),[sample[0]]);

const book = {id:1,title:"Matthew",osis:"Matt",chapterCount:28,sort:1,work:1,language:"grc"};
const defaults = defaultsForExport("Test",[1]);
const parsed = parseExportOptions({...defaults,appendix:true,back:false,excludedArticles:["article:1","article:1"]},[book]);
if (typeof parsed === "string") throw Error(parsed);
assert.deepEqual(parsed.excludedArticles,["article:1"]);
assert.equal(parsed.back,false);
assert(!("appendix" in parsed));
assert.equal(typeof parseExportOptions({...defaults,excludedArticles:["article:-1"]},[book]),"string");

const data:ExportData = {title:"Test",notices:[],projectIntros:[{body:"Project article"}],chapters:[{book,number:1,chapterIntros:[{body:"Chapter article"}],verses:[]}],matter:[
  {id:1,position:1,section:"front",kind:"preface",title:"A preface",content:null,start_on_recto:false,project_page_footnotes:[]},
  {id:2,position:2,section:"back",kind:"appendix",title:"An appendix",content:null,start_on_recto:false,project_page_footnotes:[]},
  {id:3,position:3,section:"back",kind:"glossary",title:"Glossary",content:null,start_on_recto:false,project_page_footnotes:[]},
]};
const noNotes = {...defaults,commentary:false};
assert(hasPrintableChapter(data.chapters[0],noNotes));
const sections = sectionsForPrint(data,noNotes);
assert(sections.flatMap(section=>section.blocks).some(block=>block.html.includes("Chapter article")));
assert.deepEqual(sections.slice(-2).map(section=>section.title),["An appendix","Glossary"]);
assert(!sectionsForPrint(data,{...noNotes,back:false}).some(section=>["An appendix","Glossary"].includes(section.title)));
console.log("Article references, picker filters, saved exclusions, independent articles, and appendices in back matter passed.");
