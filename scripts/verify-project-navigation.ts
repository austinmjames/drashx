import assert from "node:assert/strict";
import {parseProjectResumePosition,projectResumePositionHref} from "../lib/project-passage";
import {projectNavigationGroups} from "../lib/project-navigation";

const slug="current-project";
const root="/projects/"+slug;
const args={slug,pathname:root,mayWrite:true,mayManage:true,canPublish:true};
const items=(options:Partial<typeof args>&{articlesOpen?:boolean;verse?:string}={})=>projectNavigationGroups({...args,...options}).flatMap(group=>group.destinations);
assert(items().find(item=>item.id==="overview")?.current);
assert.equal(items().find(item=>item.id==="overview")?.href,"/projects");
assert(!items().some(item=>item.label==="Export"));
const primary=projectNavigationGroups(args)[0].destinations;
assert.deepEqual(primary.map(item=>item.label),["Editor","Articles","Resources","Projects"]);
assert.equal(projectNavigationGroups(args).length,1);
assert.equal(items().find(item=>item.id==="research")?.href,"/research/resources");
assert(!items().some(item=>["People","Ownership transfer","Revision history","Published editions","Notebook","Library","Texts"].includes(item.label)));
for(const pathname of ["/library","/browse","/browse/judaism","/research/resources","/research/people-places","/research/maps-timelines","/search/concordance","/browse/verse-of-the-day"]){assert(items({pathname}).find(item=>item.id==="research")?.current);}
assert(!items({canPublish:false}).some(item=>item.label==="Export"));
assert(!items({pathname:root+"/export"}).some(item=>item.label==="Export"));
const same=root+"/commentary/matthew/3";
assert.equal(items({pathname:same}).find(item=>item.id==="articles")?.href,root+"/articles");
assert.equal(items({pathname:same,verse:"7-9"}).find(item=>item.id==="articles")?.href,root+"/articles");
assert.equal(items({pathname:same,articlesOpen:true,verse:"7"}).find(item=>item.id==="reader")?.href,same+"?v=7");
assert.equal(items({pathname:same,verse:"7&intro=other"}).find(item=>item.id==="reader")?.href,same);
assert(items({pathname:same,articlesOpen:true}).find(item=>item.id==="articles")?.current);
assert(!items({pathname:same,articlesOpen:true}).find(item=>item.id==="reader")?.current);
assert(!items({pathname:"/projects/other/commentary/matthew/3"}).some(item=>item.href?.startsWith("/projects/other")));
assert.deepEqual(projectNavigationGroups({...args,slug:null})[0].destinations.map(x=>[x.label,Boolean(x.href)]),[["Editor",false],["Articles",false],["Resources",true],["Projects",true]]);
console.log("Verified project scope, permissions, stable navigation and inactive roadmap destinations.");

const section=parseProjectResumePosition("current-project~section~mishnah/berakhot/first");
assert(section);assert.equal(projectResumePositionHref(section),root+"/sections/mishnah/berakhot/first");
assert.equal(projectNavigationGroups({...args,pathname:"/research/resources",resumeHref:projectResumePositionHref(section)})[0].destinations[0].href,root+"/sections/mishnah/berakhot/first");
const explicit=parseProjectResumePosition("current-project~matthew~3~7~9");
assert(explicit);assert.equal(projectResumePositionHref(explicit),root+"/commentary/matthew/3?v=7-9#verse-number-7");
for(const raw of ["other~section~../secrets","other~section~//evil.example","other~section~mishnah?x=1","other~matthew~0","other~matthew~1~x"])assert.equal(parseProjectResumePosition(raw),null);
assert.equal(projectNavigationGroups({...args,pathname:"/research/resources",resumeHref:"/projects/denied/sections/mishnah"})[0].destinations[0].href,root+"/commentary/genesis/1");

// Community badge includes followed-profile statuses as well as project updates (#657).
for (const n of [1, 2]) {
  const review=projectNavigationGroups({...args,communityAttention:n})[0].destinations.find(item=>item.id==="review");
  assert.equal(review?.badge,n);
  assert.equal(review?.attentionLabel,"Review, "+n+" unread "+(n===1?"update":"updates"));
}
