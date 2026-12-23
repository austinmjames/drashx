import assert from "node:assert/strict";
import {inspectIntroDocument,introDocumentText} from "../lib/chapter-intro-document";
import {articleCharacterCount,articleLengthError,decodeArticleLimit,effectiveArticleLimit,FREE_ARTICLE_LIMIT,PRO_ARTICLE_LIMIT,ARTICLE_DOCUMENT_BYTES} from "../lib/article-length";
const doc=(text:string)=>JSON.stringify({type:"doc",content:[{type:"paragraph",content:[{type:"text",text,marks:[{type:"bold"}]}]}]});
assert.equal(articleCharacterCount(" \uFEFF😀שָ\n "),3); // supplementary emoji + Hebrew letter + mark; trailing newline trimmed
for(const count of [49_999,50_000,50_001,149_999,150_000,150_001]){
 for(const glyph of ["a","😀","ש"]){
  const result=inspectIntroDocument(doc(glyph.repeat(count)));
  if(count>PRO_ARTICLE_LIMIT){assert.deepEqual(result,{ok:false,reason:"length"});continue;}
  assert(result.ok);assert.equal(result.count,count);assert.equal(articleCharacterCount(result.body),count);
  assert.equal(introDocumentText(result.document),result.body);
 }
}
const formatted=inspectIntroDocument(JSON.stringify({type:"doc",content:[
 {type:"heading",attrs:{level:2},content:[{type:"text",text:"Heading"}]},
 {type:"paragraph",content:[{type:"text",text:"שָׁלוֹם",marks:[{type:"italic"}]},{type:"hardBreak"},{type:"text",text:"😀"},{type:"footnoteReference",attrs:{body:"A separately bounded footnote"}}]},
 {type:"orderedList",attrs:{start:2},content:[{type:"listItem",content:[{type:"paragraph",content:[{type:"text",text:"End"}]}]}]}
]}));
assert(formatted.ok);assert.equal(formatted.body,"Heading\nשָׁלוֹם\n😀\nEnd");assert.equal(formatted.count,articleCharacterCount(formatted.body));
assert.deepEqual(inspectIntroDocument(doc(" ")),{ok:false,reason:"empty"});
assert.deepEqual(inspectIntroDocument("{not JSON"),{ok:false,reason:"invalid"});
assert.deepEqual(inspectIntroDocument("x".repeat(ARTICLE_DOCUMENT_BYTES+1)),{ok:false,reason:"payload"});
assert.equal(effectiveArticleLimit(FREE_ARTICLE_LIMIT,120_000),120_000);
assert.equal(effectiveArticleLimit(FREE_ARTICLE_LIMIT,49_999),50_000);
assert.match(articleLengthError(50_000,120_000),/without increasing/);
for(const value of ["150000",null,{},true,999999])assert.equal(decodeArticleLimit(value),20_000);
assert.equal(decodeArticleLimit(150_000),150_000);
console.log("Article Unicode boundaries, text vs formatting, independent payload/footnote bounds, downgrade and safe capability PASS");
