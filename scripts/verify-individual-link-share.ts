import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {ShareHashtagsField} from "../app/components/share-hashtags-field";
import {withHashtags,withStoredHashtags} from "../lib/share-hashtags";
import assert from "node:assert/strict";
import {canWithdrawLinkShare,decodeLinkShare,decodeLinkShareState,approvedLinkShareData,decodeManagedLinkShares,linkShareReviewPath} from "../lib/link-share";
import {composePublicWorkShare,shareHashtags} from "../lib/public-work-sharing";
import {publicWorkPassage} from "../lib/public-work-passage";
import {analyticsPage} from "../lib/analytics-tag";
const id="72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa";
const raw={id,kind:"commentary",title:"A note",body:"A shared note",reference:"Genesis 1:1",footnotes:[],byline:null,book_slug:"genesis",chapter_number:1,shared_at:"2026-12-22T17:00:00Z",project_tag:"ApprovedProject",religion_tag:"Judaism",project_id:123,author_id:"private"};
const share=decodeLinkShare(raw);assert(share);
assert(!("project_id" in share));assert(!("author_id" in share));assert.equal(publicWorkPassage(share)?.verses[0].osisId,"Gen.1.1");
const data=approvedLinkShareData(share,"https://www.drashx.com");assert(data);assert.equal(data.url,"https://www.drashx.com/shared-works/"+id);assert.equal(data.religionTag,"Judaism");
assert.match(composePublicWorkShare(data,{tags:shareHashtags(data)}),/#Judaism #ApprovedProject #drashx/);
assert.equal(decodeLinkShare({...raw,id:"1"}),null);assert.equal(decodeLinkShare({...raw,project_tag:"bad tag"}),null);
assert.equal(share.project,null);assert.deepEqual(decodeLinkShare({...raw,project:{public_id:id,title:"Public project"}})?.project,{id,title:"Public project"});
for(const project of [null,"x",{public_id:"1",title:"T"},{public_id:id,title:" "},{public_id:id}])assert.equal(decodeLinkShare({...raw,project})?.project,null);
const article=decodeLinkShare({...raw,kind:"article",reference:"Project article",book_slug:null,chapter_number:null});assert(article);assert.equal(publicWorkPassage(article),null);
assert.equal(analyticsPage("/shared-works/"+id),null);
assert.equal(linkShareReviewPath("one","commentary",2),"/projects/one/link-share/commentary/2");
assert.equal(decodeManagedLinkShares([{...raw,state:"shared",revision:2,visible:true,source_id:1}])[0].sourceId,1);
const state=decodeLinkShareState({enabled:true,can_author:true,can_owner:false,source_changed:false,revision:1,state:"pending",id,source_hash:"a".repeat(64),source:raw,snapshot:raw,visible:false});
assert(state);assert.equal(state.snapshot?.projectTag,"ApprovedProject");assert.equal(state.visible,false);
console.log("Individual link-only share projection, private analytics exclusion, canonical verse, article-only and consent metadata PASS");

assert.equal(canWithdrawLinkShare(state),true,"pending requests can be cancelled");
assert.equal(canWithdrawLinkShare({...state,state:"shared"}),true,"invisible links are still revocable");
assert.equal(canWithdrawLinkShare({...state,state:"withdrawn"}),false);
assert.equal(canWithdrawLinkShare({...state,state:"none",id:null,revision:0}),false);
assert.equal(canWithdrawLinkShare({...state,canAuthor:false,canOwner:false}),false);
// One hashtag box: no spaces or symbols, no repeats, #drashx never twice, and a limit.
assert.deepEqual(withHashtags([],"Book of Job, judaism,#Judaism,DrashX,!!",8),["BookofJob","judaism"]);
assert.deepEqual(withStoredHashtags(["A","B"],"C"),["A","B"]);
// Suggested and typed hashtags are both stored without vowel points, including letters that carry their point with them (U+FB2A).
for(const title of ["בְּרֵאשִׁית","ברא\ufb2aית"]){
 assert.deepEqual(withStoredHashtags(["Judaism"],title),["Judaism",title.normalize("NFKC").replace(/\p{M}/gu,"")]);
 const form=renderToStaticMarkup(createElement(ShareHashtagsField,{initial:["Judaism",title]})),saved=/name="projectTag" value="([^"]*)"/.exec(form)?.[1]??"";
 assert.match(saved,/^[\p{L}\p{N}_]+$/u,"a suggested hashtag can be saved as it is");assert(form.includes(`Remove hashtag ${saved}`));
}
console.log("Share hashtags PASS");
