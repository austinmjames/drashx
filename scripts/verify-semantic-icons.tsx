import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {Bell,BookOpen,Compass,FileText,LibraryBig,MessageSquareCheck,SquarePen} from "lucide-react";
import {semanticIcons,projectDestinationIcons} from "../app/components/semantic-icons";
assert.equal(semanticIcons.books,BookOpen);
assert.equal(semanticIcons.library,LibraryBig);
assert.equal(semanticIcons.resources,Compass);
assert.equal(semanticIcons.articles,FileText);
assert.equal(semanticIcons.editor,SquarePen);
assert.equal(semanticIcons.notifications,Bell);
assert.equal(semanticIcons.review,MessageSquareCheck);
assert.notEqual(semanticIcons.notifications,semanticIcons.review);
assert.equal(projectDestinationIcons.articles,semanticIcons.articles);
assert.equal(projectDestinationIcons.research,semanticIcons.library);
for(const path of ["app/components/mobile-workspace-navigation.tsx","app/projects/[slug]/project-navigation.tsx","app/components/global-navigation-client.tsx","app/library/library-tabs.tsx","app/components/reference-search.tsx","app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx"]){
  const source=readFileSync(path,"utf8");assert(source.includes("semantic-icons"),path);
}
// One glyph per meaning: each retired twin names the icon to use instead.
const retired:Record<string,string>={BookOpenText:"BookOpen",BookText:"BookOpen",NotebookText:"FileText",Files:"FileText",FileDown:"Download",Users:"UsersRound",User:"UserRound",
  CircleUserRound:"UserRound",UserRoundPlus:"UserPlus",Lock:"LockKeyhole",Library:"LibraryBig",Folder:"FolderOpen",Settings2:"Settings",ArrowLeft:"ChevronLeft",Globe2:"Globe",
  PenLine:"Pencil",MoreHorizontal:"Ellipsis",CheckCircle2:"CircleCheck",FilePenLine:"SquarePen"};
// Pictures people choose for a project or profile are artwork, not controls.
const artwork=/project-icon\/|project-badge|profile-avatar|gemini-avatar/;
// Marketing, legal and published reading pages keep their own title scale.
const ownTitles=/^app\/(page|not-found)\.tsx|^app\/(for|pricing|legal|published-projects|published-research|published-works|people|help|changelog|read)\/|page-header/;
const problems:string[]=[];
for(const raw of readdirSync("app",{recursive:true,encoding:"utf8"}).filter(name=>name.endsWith(".tsx")).map(name=>"app/"+name)){
  const path=raw.replaceAll("\\","/");
  const source=readFileSync(path,"utf8");
  const names=/import\s*\{([^}]*)\}\s*from\s*["']lucide-react["']/.exec(source)?.[1].split(",").map(name=>name.trim().split(" as ")[0]).filter(Boolean)??[];
  if(names.length&&!artwork.test(path)){
    for(const name of names)if(retired[name])problems.push(`${path}: use ${retired[name]} instead of ${name}`);
    for(const name of names)if(new RegExp(`<${name}\\s[^<>]*strokeWidth=`).test(source))problems.push(`${path}: ${name} sets its own line width; globals.css sets it once`);
  }
  if(!ownTitles.test(path)&&/<h1[^>]*className="[^"]*text-(?:lg|xl|2xl|3xl|4xl|\[)/.test(source))problems.push(`${path}: use PageHeader or pageTitleClass for the page title`);
}
assert.deepEqual(problems,[],problems.join("\n"));
assert.match(readFileSync("app/globals.css","utf8"),/svg\.lucide \{ stroke-width: 1\.5px; \}/);
console.log("Semantic navigation, articles, notifications, resource and search icon consistency, one line width and one title size PASS");
