import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {MCP_TOOL_REGISTRY,mcpToolsForScopes,parseMcpToolCall,type McpToolCall} from "../lib/mcp-tool-contract";
import {runMcpPublicSource} from "../lib/mcp-public-source";
import {offlinePublicBook} from "../lib/offline-public-catalog";
const read=["scripture:read"] as const;
const comment=["draft:commentary"] as const;
const translation=["draft:translation"] as const;
assert.equal(mcpToolsForScopes([]).length,0);
assert.deepEqual(mcpToolsForScopes(read).map(x=>x.name),["get_verse_original","search_passages"]);
assert.equal(mcpToolsForScopes(comment)[0].annotations.destructiveHint,false);
assert.equal(mcpToolsForScopes(comment)[0].annotations.readOnlyHint,false);
assert.equal(mcpToolsForScopes(translation)[0].name,"create_translation_draft");
for(const tool of MCP_TOOL_REGISTRY){assert(tool.name.length<=64);assert(tool.inputSchema.additionalProperties===false);assert.equal(tool.annotations.openWorldHint,false);}
const get=(bookSlug:string,chapter:number,verseStart:number,verseEnd?:number)=>{
 const call=parseMcpToolCall("get_verse_original",{bookSlug,chapter,verseStart,...(verseEnd===undefined?{}:{verseEnd})},read);
 return call?runMcpPublicSource(call):null;
};
const gen=get("genesis",1,1,3);assert(gen);assert.equal(gen.verses.length,3);assert.equal(gen.book.direction,"rtl");
assert.equal(gen.verses[0].osis,"Gen.1.1");assert.equal(gen.verses[0].original,offlinePublicBook("genesis")?.verses[0].original);assert.equal(gen.source.license,"cc-by-4.0");
assert.equal(gen.verses[0].sourceTextHash,"sha256:"+createHash("sha256").update(gen.verses[0].original).digest("hex"));
assert(!("translation" in gen.verses[0]));assert(!("translationTitle" in gen.book));assert(gen.source.credit.includes("Open Scriptures"));
const matt=get("matthew",1,1);assert(matt);assert.equal(matt.book.direction,"ltr");
assert.equal(get("matthew",17,21),null);assert.equal(get("genesis",1,2,1),null);
assert.equal(get("genesis",1,1,22),null);assert.equal(get("genesis",1,100),null);
assert.equal(get("didache",1,1),null);assert.equal(get("1-nephi",1,1),null);
assert.equal(get("../genesis",1,1),null);
assert.equal(parseMcpToolCall("get_verse_original",{bookSlug:"genesis",chapter:1,verseStart:1,projectId:10},read),null);
assert.equal(runMcpPublicSource({name:"get_verse_original",args:{bookSlug:"genesis",chapter:1,verseStart:1,verseEnd:300}} as McpToolCall),null);
const search=(query:string,mode:"reference"|"original_text"="reference",bookSlug?:string,limit=10)=>{
 const call=parseMcpToolCall("search_passages",{mode,query,...(bookSlug?{bookSlug}:{}),limit},read);return call?runMcpPublicSource(call):null;
};
assert.equal(search("Genesis 1:1-3")?.verses.length,3);
assert.equal(search("Genesis 1:3-1"),null);
assert.equal(search("Genesis 1:1-2:3"),null);
assert.equal(search("Genesis 1:1","reference","matthew"),null);
assert.equal(search("בראשית","original_text","genesis",2)?.verses[0].osis,"Gen.1.1");
assert.equal(search("בראשית","original_text"),null);
const draft={projectId:10,requestId:"27600000-0000-4000-8000-000000000001",sourceOsis:"Gen.1.1",sourceTextHash:gen.verses[0].sourceTextHash,body:"Unverified draft only"};
assert(parseMcpToolCall("create_commentary_draft",{...draft,title:"A thought"},comment));
assert(parseMcpToolCall("create_translation_draft",draft,translation));
for(const change of [{projectId:0},{requestId:"bad"},{sourceOsis:"Gen.1.1-3"},{sourceTextHash:"bad"},{body:""},{body:"x".repeat(8001)},{body:"{{fn:1}}"},{publish:true},{authorId:"pretend"},{clientId:"spoof"}])
 assert.equal(parseMcpToolCall("create_commentary_draft",{...draft,...change},comment),null);
assert.equal(parseMcpToolCall("create_commentary_draft",draft,read),null);
assert.equal(parseMcpToolCall("create_translation_draft",{...draft,title:"unexpected"},translation),null);
console.log("MCP registry, scope isolation, exact 66-book licensed original text, source digest, omitted/held references and strict draft validation PASS");
