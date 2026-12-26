import assert from "node:assert/strict";
import {profileShare,projectShare,homeShareImage} from "../lib/public-identity-share";
import {identityShareMetadata} from "../lib/public-identity-share-metadata";
import {shareImageTitleLines} from "../lib/share-image-bidi";
import {rasterShareText} from "../lib/share-card-fonts";
import {startingAvatar} from "../lib/avatar";
import {decodePublishedProject} from "../lib/public-project-publication";
const handle="fixture-author",profile={public_name:"Fixture Author",handle,bio:"Public summary",status:"Never include status",religion:"Never include religion",denomination:"Never include tradition",primary_language:"",image_data:null,avatar_look:startingAvatar,author_url:"",organization_name:"",organization_url:"",project_titles:["Never include project"],interests:[],followers_count:10};
const proof=[{handle,public_name:profile.public_name}];
const good=profileShare(handle,profile,proof)!;assert.equal(good.title,profile.public_name);assert.equal(good.description,profile.bio);assert.deepEqual(good.avatar,startingAvatar);
for(const forbidden of [profile.status,profile.religion,profile.denomination,profile.project_titles[0],"followers_count"])assert(!JSON.stringify(good).includes(forbidden));
for(const invalid of [null,[],[{handle:"other-author",public_name:profile.public_name}],[{handle,public_name:"Old public name"}]])assert.equal(profileShare(handle,profile,invalid),null);
assert.equal(profileShare(handle,null,proof),null);assert.equal(profileShare("../bad",profile,proof),null);
const project=projectShare(decodePublishedProject({public_id:"49100000-0000-4000-8000-000000000001",title:"מִקְרָא بسم λόγος",about:"Approved summary",icon:null,private_draft:"Never include project draft"}));
assert(project);assert(!JSON.stringify(project).includes("Never include"));
for(const [kind,value] of [["profile",good],["project",project]] as const){
  const metadata=identityShareMetadata(kind,value);assert.match(JSON.stringify(metadata),/card\.png\?v=4/);assert.equal(metadata.robots&&typeof metadata.robots==="object"&&"index" in metadata.robots?metadata.robots.index:null,kind==="project");
  const generic=identityShareMetadata(kind,null);assert(JSON.stringify(generic).includes(homeShareImage));assert(!JSON.stringify(generic).includes(value.title));assert(!JSON.stringify(generic).includes(value.path));
}
assert.deepEqual(shareImageTitleLines("אבג דהו זחט",4).lines,["גבא","והד","טחז"]);
assert.equal(rasterShareText("מִקְרָא λόγος بسم"),"מִקְרָא λόγος بسم");
assert.equal(rasterShareText("🔍"),"�");
console.log("Verified public-only exact handle and project identity projections, metadata privacy, noindex and generic fallback.");
