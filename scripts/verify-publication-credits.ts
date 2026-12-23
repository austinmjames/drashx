import assert from "node:assert/strict";
import {defaultsForExport,parseExportOptions} from "../lib/project-export-options";
import {parseExportCredits} from "../lib/export-credits";
import {decodeCreditCatalog,defaultContributorCredit,restoreContributorCredits,removeContributorCredit,resolveCurrentCredits,stripLinkedCreditNames,sameCreditChoices,parsePublicationCredit,normalizePublicationRole} from "../lib/publication-credits";
const [a,b,c,d]=Array.from({length:4},(_,i)=>"23200000-0000-4000-8000-"+String(i+1).padStart(12,"0"));
const catalog=decodeCreditCatalog({enabled:true,unknown_articles:2,overflow:0,candidates:[
 {user_id:a,name:"Approved Name",label:"member-a",editor:true,translator:true},
 {user_id:b,name:"permitted-handle",label:"permitted-handle",editor:false,translator:true},
 {user_id:c,name:null,label:"not-approved",editor:true,translator:false},
]})!;
assert(catalog?.enabled);assert.deepEqual(defaultContributorCredit(catalog.candidates[0]),{contributorId:a,name:"Approved Name",role:"other",customRole:"Editor & Translator"});
const legacy=defaultsForExport("Title",[1]);legacy.fields.publisher="Press";
const initial=restoreContributorCredits(legacy,catalog);
assert.deepEqual(initial.credits?.map(x=>x.name),["Press","Approved Name","permitted-handle",""]);
assert.equal(typeof resolveCurrentCredits(initial,catalog,true),"string");
assert.equal(typeof resolveCurrentCredits({...initial,credits:[]},catalog,true),"string");
const omitted=removeContributorCredit(initial,3);assert.deepEqual(omitted.creditExclusions,[c]);
assert.deepEqual(restoreContributorCredits(stripLinkedCreditNames(omitted),catalog),omitted);
const stored=resolveCurrentCredits(omitted,catalog,false);
assert.equal(typeof stored,"object");if(typeof stored==="string")throw Error(stored);
assert.deepEqual(stored.credits?.map(x=>x.name),["Press","",""]);
assert.equal(sameCreditChoices(omitted,stored),true);
const printed=resolveCurrentCredits(omitted,catalog,true);
assert.equal(typeof printed,"object");
const changed={...catalog,candidates:catalog.candidates.map(x=>x.id===a?{...x,name:"Revised"}:x)};
assert.equal(typeof resolveCurrentCredits(omitted,changed,true),"string");
assert.equal(typeof resolveCurrentCredits(omitted,null,true),"string");
const retry=restoreContributorCredits(stored,changed);assert.equal(retry.credits?.[1].name,"Revised");
assert.equal(typeof resolveCurrentCredits(retry,changed,true),"object");
const withdrawal={...catalog,candidates:catalog.candidates.map(x=>x.id===b?{...x,name:null}:x)};
assert.equal(typeof resolveCurrentCredits(omitted,withdrawal,true),"string");
assert.equal(typeof resolveCurrentCredits(omitted,{...catalog,candidates:[...catalog.candidates,{id:d,name:"New Author",label:null,editor:true,translator:false}]},true),"string");
assert.equal(typeof resolveCurrentCredits({...omitted,credits:[{contributorId:d,name:"Forged",role:"author"}]},catalog,true),"string");
assert.equal(parseExportCredits([{contributorId:a,name:"",role:"editor"},{contributorId:a,name:"duplicate",role:"translator"}]),null);
assert.equal(parseExportCredits([{contributorId:"not-uuid",name:"Name",role:"editor"}]),null);
assert.equal(decodeCreditCatalog({enabled:true,unknown_articles:0,overflow:0,candidates:[{user_id:a,name:null,label:null,editor:false,translator:false}]}),null);
assert.deepEqual(parsePublicationCredit({enabled:true,credit:"Pen",allow_username:false,revision:1,username:"handle"}),{enabled:true,credit:"Pen",allowUsername:false,revision:1,username:"handle"});
assert.equal(typeof parseExportOptions({...initial,creditExclusions:[a]},[{id:1,title:"Genesis",chapterCount:50,sort:1,work:1,language:"he"}]),"string");
console.log("Publication credits: contributor names and fallback, pending omission, legacy/manual, order/reopen, server resolution, no stale/forged name, and withdrawal PASS");

assert.equal(normalizePublicationRole("  Research   editor  "),"Research editor");
assert.equal(normalizePublicationRole("Role\u202E"),null);
assert.equal(normalizePublicationRole("x".repeat(81)),null);
const pref=decodeCreditCatalog({enabled:true,unknown_articles:0,overflow:0,candidates:[{user_id:a,name:"Approved",label:null,editor:true,translator:false,preferred_role:"Research editor"},{user_id:b,name:null,label:null,editor:true,translator:false,preferred_role:"Private"}]})!;
assert.deepEqual(defaultContributorCredit(pref.candidates[0]),{contributorId:a,name:"Approved",role:"other",customRole:"Research editor"});
assert.equal(pref.candidates[1].preferredRole,undefined);
const savedRole=restoreContributorCredits({...legacy,credits:[{contributorId:a,name:"",role:"translator"}]},pref);
assert.equal(savedRole.credits?.[0].role,"translator"); // owner-selected saved role and history are preserved
console.log("Approved contributor role defaults, bounded custom role and explicit owner choice PASS");
