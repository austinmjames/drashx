import assert from "node:assert/strict";
import { resolveProjectPublicPageHref } from "../app/projects/[slug]/project-public-page-link";
import type { ProjectPublicationState } from "../lib/public-project-publication";

const uuid="12345678-1234-1234-1234-123456789abc";
const expected="/published-projects/"+uuid;
const publication:ProjectPublicationState={enabled:true,published:true,publicId:uuid,revision:1,currentTitle:"Fixture",currentAbout:"",currentBadge:null,earlierBadge:null,currentStartDate:null,currentCollaboratorCount:null,currentProgress:null,publishedTitle:"Fixture",publishedAbout:"",publishedBadge:null,publishedStartDate:null,publishedCollaboratorCount:null,publishedProgress:null,showPublicWorks:false,detailsReady:false};
assert.equal(resolveProjectPublicPageHref(expected,null),expected);
assert.equal(resolveProjectPublicPageHref("/published-projects/private",null),"/published-projects/private");
for(const invalid of ["/projects/private-slug","/published-projects/123","https://evil.invalid",expected+"?token=1",expected+"/extra",null])assert.equal(resolveProjectPublicPageHref(invalid,null),null);
assert.equal(resolveProjectPublicPageHref(null,publication),expected);
assert.equal(resolveProjectPublicPageHref(null,{...publication,published:false}),null);
assert.equal(resolveProjectPublicPageHref(null,{...publication,enabled:false}),null);
console.log("Project public action: opaque public UUID, neutral private preview and safe old-schema fallback PASS");
