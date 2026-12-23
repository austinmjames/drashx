import assert from "node:assert/strict";
import {activeMentionQuery,mentionChoices,mentionsInBody,parseMentionTargets,parseReviewQuery,reviewHref,reviewTargetHref,safeReviewReturn,scopedReviewReturn,reviewSource,reviewAnchor,reviewFilterStatus,reviewWithoutCursor,reviewAuthorOptions} from "../lib/personal-review";
const user="22222222-2222-4222-8222-222222222222",a={user_id:user,label:"@editor"};
assert.deepEqual(parseMentionTargets([a]),[a]);assert.equal(parseMentionTargets([a,a]),null);assert.equal(parseMentionTargets([ {...a,label:"@bad\n"} ]),null);assert.deepEqual(mentionsInBody("removed",[a]),[]);assert.deepEqual(activeMentionQuery("Question @ed",12),{query:"@ed",start:9,end:12});assert.equal(activeMentionQuery("foo@example",11),null);assert.deepEqual(mentionChoices([a],"@ED"),[a]);
const query=parseReviewQuery({mode:"mentions",project:"example",before:"2026-12-20T00:00:00Z",beforeId:"91"});assert.equal(query.beforeId,91);assert.equal(parseReviewQuery({mode:"bad",project:"../evil",before:"not-date",beforeId:"1"}).mode,"unresolved");assert.equal(safeReviewReturn("//evil.test/review"),undefined);assert.equal(safeReviewReturn("/review?mode=mentions&evil=1#review-reply-22"),"/review?mode=mentions#review-reply-22");assert.equal(safeReviewReturn(reviewHref(query)),reviewHref(query));
const href=reviewTargetHref({reply_id:2,commentary_id:3,project_slug:"example",book_slug:"genesis",chapter_number:4,verse_number:5},query)!;const url=new URL(href,"https://drashx.com");assert.equal(url.pathname,"/projects/example/commentary/genesis/4");assert.equal(url.searchParams.get("reply"),"2");assert.equal(url.searchParams.get("commentary"),"3");assert.equal(url.searchParams.get("reviewReturn"),reviewHref(query,2));assert.equal(url.hash,"#verse-number-5");console.log("Review identity, stable return URL, exact reply anchor, and mention selection passed.");

const typed=parseReviewQuery({mode:"activity",project:"example",before:"2026-12-20T00:00:00Z",beforeId:"91",beforeKind:"article"});
assert.equal(typed.beforeKind,"article");
const articleReturn=reviewHref(typed,91,"article");
assert.equal(articleReturn,"/review?mode=activity&project=example&before=2026-12-20T00%3A00%3A00Z&beforeId=91&beforeKind=article#review-article-reply-91");
assert.equal(safeReviewReturn(articleReturn),articleReturn);
assert.equal(scopedReviewReturn(articleReturn,"example",91,"article"),articleReturn);
assert.equal(scopedReviewReturn(articleReturn,"different",91,"article"),undefined);
assert.equal(scopedReviewReturn(articleReturn,"example",91,"commentary"),undefined);
assert.equal(scopedReviewReturn(articleReturn,"example",92,"article"),undefined);
assert.equal(reviewSource("other"),null);assert.notEqual(reviewAnchor(91,"article"),reviewAnchor(91,"commentary"));
console.log("Typed review cursor and exact source/project return anchors passed.");


const filtered=parseReviewQuery({mode:"activity",project:"example",status:"unresolved",user,before:"2026-12-20T00:00:00Z",beforeId:"91",beforeKind:"article"});
assert.equal(filtered.status,"unresolved");assert.equal(filtered.user,user);assert.equal(reviewFilterStatus(filtered),"unresolved");
assert.equal(reviewFilterStatus({mode:"unresolved"}),"unresolved");assert.equal(reviewFilterStatus({mode:"activity"}),"all");
const returnFiltered=reviewHref(filtered,91,"article");
assert.equal(safeReviewReturn(returnFiltered),returnFiltered);
assert.equal(scopedReviewReturn(returnFiltered,"example",91,"article"),returnFiltered);
assert.equal(parseReviewQuery({status:"read",user:"not-uuid"}).user,undefined);
assert.equal(parseReviewQuery({status:"read",user:"not-uuid"}).status,undefined);
assert.deepEqual(reviewWithoutCursor(filtered),{mode:"activity",project:"example",status:"unresolved",user});
assert.deepEqual(reviewAuthorOptions([a]),[{value:user,label:"@editor"}]);assert.equal(reviewAuthorOptions([a,a]),null);
assert.equal(reviewAuthorOptions([{user_id:"bad",label:"Private name"}]),null);
assert.equal(reviewAuthorOptions([{...a,label:"Name\nwith control"}]),null);
console.log("Review status/author validation, filter-preserving typed return and cursor reset passed.");

assert.deepEqual(reviewAuthorOptions([{user_id:"22100000-0000-4000-8000-000000000001",label:"Collaborator · deadbeef"}]),[{value:"22100000-0000-4000-8000-000000000001",label:"Former collaborator"}]);
