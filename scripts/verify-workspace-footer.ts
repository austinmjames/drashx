import assert from "node:assert/strict";
import {createElement} from "react";
import {renderToStaticMarkup} from "react-dom/server";
import {AppRouterContext} from "next/dist/shared/lib/app-router-context.shared-runtime";
import {LegalSettings} from "../app/settings/legal-settings";
import {analyticsPage} from "../lib/analytics-tag";
import {showWorkspaceFooter} from "../lib/workspace-footer";
for(const route of ["/projects","/projects/author/commentary/genesis/1","/projects/author/export","/review","/profile/view","/settings","/account","/library","/research/resources","/search/concordance","/browse","/read/genesis/1","/people/public-name","/research/texts","/admin"]){assert(!showWorkspaceFooter(route,true),route);assert(showWorkspaceFooter(route,false),route);}
for(const route of ["/","/pricing","/legal/privacy","/help/user-guide","/login","/changelog","/projects-other","/account/details","/legal/accept"]){assert(showWorkspaceFooter(route,true),route);assert(showWorkspaceFooter(route,false),route);}
assert.equal(analyticsPage("/review")?.path,"/review");assert.equal(analyticsPage("/settings"),null);assert.equal(analyticsPage("/read/genesis/1")?.path,"/read");
const enabled=renderToStaticMarkup(createElement(AppRouterContext.Provider,{value:{} as never},LegalSettings({analytics:true,analyticsVerified:true})));const disabled=renderToStaticMarkup(LegalSettings({analytics:false}));
assert(enabled.includes("Analytics preferences"));assert(!disabled.includes("Analytics preferences"));assert(enabled.includes("Privacy Policy")&&disabled.includes("Privacy Policy"));
console.log("Workspace footer signed-in scope, public routes and verified consent preference control passed.");
