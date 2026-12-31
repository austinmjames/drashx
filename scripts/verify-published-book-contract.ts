import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {join} from "node:path";
import {normalizePublishedBookUrl,isCanonicalPublishedBookUrl,decodePublishedBookCard,decodePublishedBookShowcase,decodePublishedBookOwnerState} from "../lib/published-book-contract";
const url="https://www.amazon.com/dp/B0ABC12345";
for(const value of [url,"https://amazon.com/dp/b0abc12345?tag=untrusted-20&ref=x","HTTPS://WWW.AMAZON.COM/Book-Title/dp/b0abc12345/#fragment","https://amazon.com/gp/product/B0ABC12345?redirect=https%3A%2F%2Fexample.invalid"]) assert.equal(normalizePublishedBookUrl(value),url);
for(const value of [null,{}, "", "https://amazon.com.evil.invalid/dp/B0ABC12345","https://amazon.com@evil.invalid/dp/B0ABC12345","https://evil.invalid@amazon.com/dp/B0ABC12345","https://amazon.com:443/dp/B0ABC12345","http://amazon.com/dp/B0ABC12345","https://amzn.to/abcdef","https://amazon.co.uk/dp/B0ABC12345","https://amazon.com/%64p/B0ABC12345","https://%61mazon.com/dp/B0ABC12345","https://amazon.com/a/../dp/B0ABC12345","https://amazon.com\\evil.invalid/dp/B0ABC12345","https://amazon.com/dp/B0ABC12345/extra","https://amazon.com/dp/B0ABC12345\n","https://amazon.com/dp/B0ABC12345?x="+"x".repeat(1000),"https://amazon.com/s?k=book","https://amazon.com/dp/𐐷0ABC12345"])assert.equal(normalizePublishedBookUrl(value),null,String(value));
assert.equal(isCanonicalPublishedBookUrl(url),true);
assert.equal(isCanonicalPublishedBookUrl(url+"?tag=untrusted-20"),false);
assert.equal(isCanonicalPublishedBookUrl(url+"\n"),false);
const card={public_id:"11111111-1111-4111-8111-111111111111",url,title:"A fixture book",author_name:"Author",blurb:"",private_id:42,work_key:"hidden"};
assert.deepEqual(decodePublishedBookCard(card),{publicId:card.public_id,url,title:card.title,authorName:card.author_name,blurb:""});
for(const bad of [{...card,url:url+"?tag=x"},{...card,title:" "},{...card,author_name:"x".repeat(161)},{...card,blurb:"x".repeat(601)},{...card,public_id:1},null])assert.equal(decodePublishedBookCard(bad),null);
const card2={...card,public_id:"11111111-1111-4111-8111-111111111112",url:"https://www.amazon.com/dp/B0ABC12346"};
const card3={...card,public_id:"11111111-1111-4111-8111-111111111113",url:"https://www.amazon.com/dp/B0ABC12347"};
assert.equal(decodePublishedBookShowcase([card,card2]),null);
assert.equal(decodePublishedBookShowcase([card,card2,{...card3,url}]),null);
assert.equal(decodePublishedBookShowcase([card,card2,{...card3,public_id:card.public_id}]),null);
assert.equal(decodePublishedBookShowcase([card,card2,card3])?.length,3);
const state={enabled:false,published:true,revision:2,url,title:card.title,author_name:card.author_name,blurb:"",showcase_requested:true,reviewed:true};
assert.equal(decodePublishedBookOwnerState(state)?.reviewed,true);
assert.equal(decodePublishedBookOwnerState({...state,published:false}),null);
assert.equal(decodePublishedBookOwnerState({...state,revision:0}),null);
assert.equal(decodePublishedBookOwnerState({...state,url:null}),null);
assert.deepEqual(decodePublishedBookOwnerState({...state,url:null,title:null,author_name:null,blurb:null,showcase_requested:false,reviewed:false})?.url,null);
console.log("Published book contract: normalized and untagged link, injection rejection, fail-closed public/owner decoding and 3-book gate PASS");

// A source boundary regression check, not a claim about arbitrary author-written
// links in manuscripts. Real export artifact QA is still required before launch.
function sources(dir:string):string[]{
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?sources(join(dir,entry.name)):/\.[cm]?[jt]sx?$/.test(entry.name)?[join(dir,entry.name)]:[]);
}
const exportSurfaces=[...sources("app"),...sources("lib")].filter(file=>/(?:export|print|backup|offline|share-card|mcp)/i.test(file));
assert.ok(exportSurfaces.length>=20);
for(const file of exportSurfaces)assert.doesNotMatch(readFileSync(file,"utf8"),/published-book-contract|my_published_book|read_public_project_book|list_public_published_books|published_book_listings/,file);
console.log(`Published-book listing isolated from ${exportSurfaces.length} export, backup, offline and share source files PASS`);
