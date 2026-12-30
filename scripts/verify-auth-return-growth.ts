import assert from "node:assert/strict";
import {authReturnFromQuery,authReturnFromUrl,safeInternalReturn} from "../lib/auth-return-path";
import {signupNextPath} from "../lib/signup-retry";
import {socialNextPath} from "../lib/social-auth";
import {pathAfterAcceptance} from "../lib/legal";
import {pathAfterProfilePrompt} from "../lib/profile";
import {publicWritingReturn,publicWritingSignup,withOpenCommentary} from "../lib/public-writing-return";
import {projectCreationHref,projectPassageHref} from "../lib/project-passage";

const target=publicWritingReturn("genesis",1,3,5);
assert.equal(target,"/read/genesis/1?v=3-5&openCommentary=1#verse-number-3");
const cta=new URL(publicWritingSignup("genesis",1,3,5),"https://drashx.invalid");
assert.equal(cta.pathname,"/register");assert.equal(authReturnFromUrl(cta.searchParams),target);
assert.equal(authReturnFromQuery({returnTo:target}),target);
assert.equal(authReturnFromQuery({next:"/projects",returnTo:target}),"/projects");
assert.equal(authReturnFromQuery({next:["/projects",target],returnTo:target}),"/projects");
assert.equal(authReturnFromUrl(new URLSearchParams("next=/a&next=/b&returnTo=/read/genesis/1")),"/projects");
for(const good of [target,"/research/words?language=he&word=%D7%90%D7%95%D7%A8#results","/published-works/72aaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa#commentary","/projects/example?tab=users#invite"]){
 assert.equal(signupNextPath(good),good);
 assert.equal(socialNextPath(good),good);
 assert.equal(pathAfterAcceptance("/legal/accept?"+new URLSearchParams({next:good})),good);
 assert.equal(pathAfterProfilePrompt(good),good);
}
for(const bad of ["https://evil.example","//evil.example","/\\evil.example","/%2fevil.example","/%5cevil.example","/foo/..//evil.example","/foo\nbar","/%00foo","/foo%ZZ", "/"+ "a".repeat(4096)]){
 assert.equal(safeInternalReturn(bad),null,bad);
 assert.equal(signupNextPath(bad),"/projects");assert.equal(pathAfterAcceptance(bad),"/projects");
 assert.equal(socialNextPath(bad),"/projects");
}
assert.equal(pathAfterAcceptance("/legal/accept?next=/projects&next=/read/genesis/1"),"/projects");
assert.equal(withOpenCommentary(projectPassageHref("fixture","genesis",1,3,5)),"/projects/fixture/commentary/genesis/1?v=3-5&openCommentary=1#verse-number-3");
assert.equal(projectCreationHref({book:"genesis",chapter:1,verse:3,openCommentary:true}),"/projects/new?book=genesis&chapter=1&v=3&openCommentary=1");
assert.equal(projectCreationHref({book:"genesis",chapter:1,openCommentary:true}),"/projects/new?book=genesis&chapter=1");
console.log("Same-origin auth return aliases, exact encoded verse/hash, nested legal/profile gates and project note intent PASS");
