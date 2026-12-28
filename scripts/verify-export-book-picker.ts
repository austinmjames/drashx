import assert from "node:assert/strict";
import {projectExportNaming} from "../lib/project-browse-tradition";
import { displayExportBook, exportBookGroups, exportBookMatches, namedExportTaxonomy, parseExportBookCoverage } from "../lib/export-book-picker";
import { defaultsForExport, parseExportOptions } from "../lib/project-export-options";
import type { BookChoiceNode } from "../app/projects/new/project-book-taxonomy";
const books=[
  {id:1,slug:"genesis",title:"Genesis"},{id:2,slug:"exodus",title:"Exodus"},
  {id:3,slug:"leviticus",title:"Leviticus"},{id:4,slug:"matthew",title:"Matthew"},
];
const node=(id:number,hebrew?:string):BookChoiceNode=>({key:`book:${id}`,title:books[id-1].title,ids:[id],hebrew,children:[]});
const roots:BookChoiceNode[]=[
  {key:"tanakh",title:"Old Testament",hebrew:"תנ״ך",ids:[1,2,3],children:[{key:"torah",title:"Torah",ids:[1,2,3],children:[node(1,"בראשית"),node(2,"שמות"),node(3,"ויקרא")]}]},
  {key:"nt",title:"New Testament",ids:[4],children:[node(4)]},
];
const coverage=parseExportBookCoverage({books:[{id:1,covered:2,translated:0},{id:2,covered:0,translated:1},{id:3,covered:0,translated:0},{id:4,covered:2,translated:2}]});
assert.ok(coverage);
assert.deepEqual(books.map(b=>b.id).filter(id=>exportBookMatches(id,"worked",coverage)),[1,2,4]);
assert.deepEqual(books.map(b=>b.id).filter(id=>exportBookMatches(id,"commentary",coverage)),[1,4]);
assert.deepEqual(books.map(b=>b.id).filter(id=>exportBookMatches(id,"translated",coverage)),[2,4]);
assert.equal(exportBookMatches(3,"all",coverage),true);
assert.equal(exportBookMatches(3,"worked",null),true);
assert.equal(parseExportBookCoverage({books:[{id:3,covered:"bad",translated:0}]}),null);
const christian=namedExportTaxonomy(roots,books,"christian",id=>exportBookMatches(id,"translated",coverage));
assert.equal(christian[0].title,"Old Testament");
assert.equal(christian[0].hebrew,undefined);
assert.equal(christian[0].children[0].title,"Pentateuch");
assert.deepEqual(christian[0].ids,[2]);
assert.deepEqual(christian[0].children[0].children.map(b=>[b.title,b.hebrew]),[["Exodus",undefined]]);
const jewish=namedExportTaxonomy(roots,books,"jewish",()=>true);
assert.equal(jewish[0].title,"Tanakh");
assert.equal(jewish[0].children[0].children[0].title,"Bereishit");
assert.equal(displayExportBook(books[0],"christian"),"Genesis");
assert.equal(displayExportBook(books[0],"jewish"),"Bereishit");
assert.deepEqual(roots[0].ids,[1,2,3]);
const idsFor = (query:string, filter:import("../lib/export-book-picker").ExportBookFilter="worked") =>
  exportBookGroups(roots,books,"christian",filter,coverage,query).flatMap(group=>group.books.map(book=>book.id));
assert.deepEqual(idsFor(""),[1,2,4]);
assert.deepEqual(idsFor("bereishit"),[1]);
assert.deepEqual(idsFor("בְּרֵאשִׁית"),[1]);
assert.deepEqual(idsFor("LEVI"),[]);
assert.deepEqual(idsFor("LEVI","all"),[3]);
assert.deepEqual(idsFor("matt","translated"),[4]);
const catalog=books.map((book,sort)=>({...book,sort,chapterCount:10,work:1,language:"he"}));
const options=defaultsForExport("Synthetic",[1]);
const named=parseExportOptions({...options,bookNaming:"christian"},catalog);
assert.equal(typeof named==="string"?named:named.bookNaming,"christian");
assert.equal(typeof parseExportOptions({...options,bookNaming:"unknown"},catalog),"string");
console.log("Export book filters use project coverage, retain canonical groups, and honor Christian/Jewish names.");

assert.equal(projectExportNaming("judaism","christian"),"jewish");
assert.equal(projectExportNaming("christianity","jewish"),"christian");
assert.equal(projectExportNaming(null,"neutral"),"neutral");
assert.equal(projectExportNaming(null,"jewish"),"jewish");
assert.equal(projectExportNaming("unrecognized","christian"),"christian");
assert.equal(options.bookNaming,undefined,"default stays inherited");
