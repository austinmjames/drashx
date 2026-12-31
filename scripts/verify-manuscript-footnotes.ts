import assert from "node:assert/strict";
import { footnoteEntries } from "../app/components/manuscript-footnote-node";
import { Schema } from "@tiptap/pm/model";
import { normalizeStudioDocument, unpackStudioEditorDocument, studioFootnotes } from "../lib/studio-document";
import { normalizeIntroDocument, introFootnotes } from "../lib/chapter-intro-document";
import { packCommentaryFootnotes, removeConfirmedUnlinkedFootnote, numberedArticleEditorDocument } from "../lib/manuscript-footnotes";
import { sectionsForPrint } from "../lib/project-export-content";
import { defaultsForExport } from "../lib/project-export-options";
import { openTranslationFootnotes, packTranslationFootnotes } from "../lib/translation-footnotes";
import type { JSONContent } from "@tiptap/core";

const paragraph = (content: JSONContent[]) => ({type:"paragraph",content});
const text = (value: string) => ({type:"text",text:value});
const marker = (body: string) => ({type:"footnoteReference",attrs:{number:99,body,key:"temp"}});
const doc = (content: JSONContent[]) => ({type:"doc",content:[paragraph(content)]});
const notes = [{sort_order:2,body:"Second"},{sort_order:5,body:"First"},{sort_order:9,body:"Legacy unlinked"}];
assert.deepEqual(removeConfirmedUnlinkedFootnote(notes,notes[1]),[notes[0],notes[2]]);
assert.equal(removeConfirmedUnlinkedFootnote([{...notes[1],body:"Edited since confirmation"}],notes[1]),null);
assert.equal(removeConfirmedUnlinkedFootnote([notes[0]],notes[1]),null);
assert.equal(removeConfirmedUnlinkedFootnote([notes[1],notes[1]],notes[1]),null);
assert.deepEqual(removeConfirmedUnlinkedFootnote([notes[1],{sort_order:10,body:"New row"}],notes[1]),[{sort_order:10,body:"New row"}]);
const legacy = doc([text("First{{fn:5}} text {{fn:2}} unresolved {{fn:81}}")]);
const legacyParsed = normalizeStudioDocument(JSON.stringify(legacy))!;
assert.ok(legacyParsed);
const restored=unpackStudioEditorDocument(legacyParsed.document, notes);
const expanded=restored.document as JSONContent;
assert.deepEqual(restored.unlinked,[notes[2]]);
assert.equal(expanded.content?.[0].content?.at(-1)?.text,"{81}");
const existing=expanded.content![0].content!;
const edited=doc([existing[0],existing[1],marker("Inserted"),existing[2],marker("First"),existing[4],existing[5]]);
const stored=packCommentaryFootnotes(edited, restored.unlinked);
assert.deepEqual(studioFootnotes(JSON.stringify(stored.notes)),[
  {sort_order:1,body:"First"},{sort_order:2,body:"Inserted"},{sort_order:3,body:"First"},{sort_order:4,body:"Legacy unlinked"},
]);
const saved=normalizeStudioDocument(JSON.stringify(stored.document))!;
assert.equal(saved.body,"First{{fn:1}}{{fn:2}} text {{fn:3}} unresolved {81}");
assert.deepEqual(unpackStudioEditorDocument(saved.document, stored.notes).unlinked, [{sort_order:4,body:"Legacy unlinked"}]);
assert.throws(()=>packCommentaryFootnotes(doc([text("Body"),marker("")])));
assert.throws(()=>packCommentaryFootnotes(doc([text("Body"),...Array.from({length:101},()=>marker("Body"))])));

const article=normalizeIntroDocument(JSON.stringify({type:"doc",content:[
  {type:"heading",attrs:{level:2},content:[text("Intro"),marker("First <unsafe>")]},
  paragraph([text("Paragraph"),marker("Second"),marker("First <unsafe>")]),
]}))!;
assert.equal(article.body,"Intro\nParagraph");
assert.deepEqual(introFootnotes(article.document),[{number:1,body:"First <unsafe>"},{number:2,body:"Second"},{number:3,body:"First <unsafe>"}]);
assert.deepEqual(article.document.content?.[0].content?.[1].attrs,{number:1, body:"First <unsafe>"});
assert.equal(normalizeIntroDocument(JSON.stringify(doc([text("Text"),marker(" ")]))),null);
assert.equal(normalizeIntroDocument(JSON.stringify(doc([marker("Footnote alone")]))),null);

const sections=sectionsForPrint({title:"Test", chapters:[], matter:[], notices:[],
  projectIntros:[{title:"Example",body:article.body,body_doc:article.document}]},
  {...defaultsForExport("Test",[]),commentary:true});
const blocks=sections.flatMap(section=>section.blocks);
assert.deepEqual(blocks.flatMap(block=>block.notes),["First &lt;unsafe&gt;","Second","First &lt;unsafe&gt;"]);
assert.equal(blocks.map(block=>block.html).join("").match(/data-note=/g)?.length,3);

const schema = new Schema({nodes:{
  doc:{content:"paragraph+"},paragraph:{content:"inline*"},text:{group:"inline"},
  footnoteReference:{group:"inline",inline:true,attrs:{number:{default:99},key:{default:"id"},body:{default:"abc"}}},
}});
assert.deepEqual(footnoteEntries(schema.nodeFromJSON(doc([text("A"),marker("Two"),text("B"),marker("Three")]))).map(({pos,number,body})=>({pos,number,body})),[
  {pos:2,number:1,body:"Two"},{pos:4,number:2,body:"Three"},
]);
console.log("Verified article and commentary numbering, ordered note storage, legacy preservation, validation, and print rendering.");

const translated = openTranslationFootnotes("One{{fn:5}}\n\nTwo{{fn:2}}", notes);
const orderedTranslation = packTranslationFootnotes(translated.document as JSONContent, translated.unlinked);
assert.deepEqual(orderedTranslation, { body: "One{{fn:1}}\n\nTwo{{fn:2}}", notes:[
  {sort_order:1,body:"First"},{sort_order:2,body:"Second"},{sort_order:3,body:"Legacy unlinked"},
] });
const editedTranslation = (translated.document as JSONContent).content!;
editedTranslation[0].content!.splice(1, 1);
const afterRemoval = packTranslationFootnotes(translated.document as JSONContent, translated.unlinked);
assert.equal(afterRemoval.body, "One\n\nTwo{{fn:1}}");
assert.deepEqual(studioFootnotes(JSON.stringify(afterRemoval.notes)), [
  {sort_order:1,body:"Second"},{sort_order:2,body:"Legacy unlinked"},
]);
assert.deepEqual(openTranslationFootnotes(afterRemoval.body, afterRemoval.notes).unlinked, [afterRemoval.notes[1]]);
assert.deepEqual(packTranslationFootnotes(doc([text("Now a plain translation.")]), []), {body:"Now a plain translation.",notes:[]});
console.log("Verified translation line breaks, sequential numbering, delete-and-save, and legacy retention.");


import { footnoteEditorDocument, footnotePlainText, footnoteRuns, serializeFootnoteDocument } from "../lib/footnote-format";
const formatted = serializeFootnoteDocument({type:"doc",content:[
  paragraph([text("Source "), {type:"text",text:"A <unsafe> λόγος", marks:[{type:"italic"}]}, text(" — שָׁלוֹם")]),
  paragraph([text("Next line")]),
]});
assert.deepEqual(footnoteRuns(formatted),[
  {text:"Source ",italic:false},
  {text:"A <unsafe> λόγος",italic:true},
  {text:" — שָׁלוֹם\nNext line",italic:false},
]);
assert.equal(serializeFootnoteDocument(footnoteEditorDocument(formatted)),formatted);
// Before this release, the UI renders body as plain text. Even that fallback
// still shows readable prose rather than a serialized document.
assert.equal(formatted,"{{dx-footnote:v1}}Source *A <unsafe> λόγος* — שָׁלוֹם\nNext line");
const escapedMarkup=serializeFootnoteDocument(doc([text("Literal *x* \\ "),{type:"text",text:"a*b\\c",marks:[{type:"italic"}]}]));
assert.equal(footnotePlainText(escapedMarkup),"Literal *x* \\ a*b\\c");
assert.equal(serializeFootnoteDocument(footnoteEditorDocument(escapedMarkup)),escapedMarkup);
for(const invalid of ["{{dx-footnote:v1}}unfinished *note","{{dx-footnote:v1}}double **marks","{{dx-footnote:v1}}bad \\q"])assert.equal(footnotePlainText(invalid),invalid);

assert.equal(footnotePlainText(formatted),"Source A <unsafe> λόγος — שָׁלוֹם\nNext line");
for(const legacy of ["Literal *asterisks* & <tags>","{{dx-footnote:v1}}not markup", "Unformatted\nText"]){
  assert.equal(footnotePlainText(legacy),legacy);
  assert.equal(serializeFootnoteDocument(footnoteEditorDocument(legacy)),legacy);
}
const formattedArticle=normalizeIntroDocument(JSON.stringify(doc([text("Body"),marker(formatted)])))!;
assert.equal(introFootnotes(formattedArticle.document)[0].body,formatted);
const orderedNotes=packCommentaryFootnotes(doc([text("A body"),marker(formatted),marker("Legacy")]));
assert.equal(studioFootnotes(JSON.stringify(orderedNotes.notes))?.[0].body,formatted);
const translationNotes=packTranslationFootnotes(doc([text("Translation"),marker(formatted)]),[]);
assert.equal(translationNotes.notes[0].body,formatted);
const printSections=sectionsForPrint({title:"Test",chapters:[],matter:[],notices:[],
  projectIntros:[{title:"Example",body:formattedArticle.body,body_doc:formattedArticle.document}]}, {...defaultsForExport("Test",[]),commentary:true});
const printed=printSections.flatMap(section=>section.blocks.flatMap(block=>block.notes));
assert.equal(printed[0],'Source <em>A &lt;unsafe&gt; <bdi lang="grc" dir="ltr">λόγος</bdi></em> — <bdi lang="he" dir="rtl">שָׁלוֹם</bdi><br>Next line');
console.log("Verified formatted notes: literal legacy text, italic spans, script text, safe print HTML, serialization and shared storage.");

// Raw REST or legacy cells must never give the editor non-unit spans. Content/footnotes stay intact.
const untrustedTable:JSONContent={type:"doc",content:[{type:"table",content:[{type:"tableRow",content:[{type:"tableCell",attrs:{colspan:9,rowspan:2,colwidth:[24]},content:[paragraph([text("Keep"),marker("Inside")])]}]}]}]};
const safeCell=numberedArticleEditorDocument(untrustedTable).content![0].content![0].content![0];
assert.equal(safeCell.attrs,undefined);assert.equal(safeCell.content![0].content![0].text,"Keep");assert.equal(safeCell.content![0].content![1].attrs?.body,"Inside");
