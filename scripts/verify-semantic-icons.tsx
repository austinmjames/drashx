import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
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
for(const path of ["app/components/mobile-workspace-navigation.tsx","app/projects/[slug]/project-navigation.tsx","app/components/global-navigation-client.tsx","app/library/page.tsx","app/research/resources/page.tsx","app/components/reference-search.tsx","app/projects/[slug]/commentary/[book]/[chapter]/studio-shell.tsx"]){
  const source=readFileSync(path,"utf8");assert(source.includes("semantic-icons"),path);
}
console.log("Semantic navigation, articles, notifications, resource and search icon consistency PASS");
