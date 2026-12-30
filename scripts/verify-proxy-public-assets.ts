import assert from "node:assert/strict";
import {readFileSync,existsSync} from "node:fs";
import ts from "typescript";
import {AsyncLocalStorage} from "node:async_hooks";
import {createRequire} from "node:module";
Object.assign(globalThis,{AsyncLocalStorage});
const {unstable_doesMiddlewareMatch}=createRequire(import.meta.url)("next/experimental/testing/server") as typeof import("next/experimental/testing/server");

// Use the actual static literal in the source, then Next's own route matcher
// compiler (not a hand-written JavaScript regex or duplicated config).
const source=ts.createSourceFile("proxy.ts",readFileSync("proxy.ts","utf8"),ts.ScriptTarget.Latest,true);
const declaration=source.statements.filter(ts.isVariableStatement).flatMap(s=>[...s.declarationList.declarations]).find(d=>ts.isIdentifier(d.name)&&d.name.text==="config");
assert(declaration?.initializer&&ts.isObjectLiteralExpression(declaration.initializer));
const matcher=declaration.initializer.properties.find(p=>ts.isPropertyAssignment(p)&&ts.isIdentifier(p.name)&&p.name.text==="matcher");
assert(matcher&&ts.isPropertyAssignment(matcher)&&ts.isArrayLiteralExpression(matcher.initializer));
const config={matcher:matcher.initializer.elements.map(e=>{
 if(ts.isStringLiteral(e))return e.text;
 assert(ts.isObjectLiteralExpression(e));
 const src=e.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(source)==="source");
 const has=e.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(source)==="has");
 assert(src&&ts.isPropertyAssignment(src)&&ts.isStringLiteral(src.initializer));
 assert(has&&ts.isPropertyAssignment(has)&&has.initializer.getText(source)==='[{ type: "header", key: "next-action" }]');
 return {source:src.initializer.text,has:[{type:"header" as const,key:"next-action"}]};
})};
const prior={matcher:["/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)"]};
export const publicAssets=[
 "/offline-sw.js","/manifest.webmanifest","/maps/terrain/v1/terrain.json","/maps/terrain/regional-v1/terrain.json","/fonts/NotoNaskhArabic-Regular.ttf",
 "/offline/index.html","/offline/theme.js","/offline/tokens.css","/offline/reader.css","/offline/public-data.js","/offline/reader.js",
 "/offline/fonts/hebrew.woff2","/offline/fonts/greek.woff2","/offline/fonts/greek-ext.woff2","/offline/fonts/LICENSE-hebrew.txt","/offline/fonts/LICENSE-greek.txt",
];
const matches=(url:string,cfg:Parameters<typeof unstable_doesMiddlewareMatch>[0]["config"]=config,headers?:Record<string,string>)=>unstable_doesMiddlewareMatch({config:cfg,nextConfig:{},url,headers});
for(const path of publicAssets){
 assert(existsSync(path==="/manifest.webmanifest"?"app/manifest.ts":"public"+path),path+" must really exist");
 assert.equal(matches(path,prior),true,path+" previously invoked proxy");
 assert.equal(matches(path),false,path+" excluded");
 assert.equal(matches(path+"?v=a"),false,path+" cache-busting query excluded");
 assert.equal(matches(path,config,{"next-action":"fixture"}),true,path+" attempted server action remains guarded");
}
const routes=["/","/read/genesis/1","/read/genesis/1/1","/projects","/projects/demo/commentary/genesis/1","/admin","/account/details","/auth/recovery","/auth/recovery/reset","/auth/callback","/login","/register","/legal/accept","/api/offline/catalog","/api/offline/book/genesis","/api/analytics","/api/shared-works/demo","/api/private.font.woff2","/offline","/offline/private","/offline/index.html/extra","/offline/fonts/secret.woff2","/offline-sw.js/extra","/fonts/private.ttf","/fontfiles/NotoNaskhArabic-Regular.ttf","/manifest.webmanifest/extra","/published-works/demo","/shared-works/demo","/join","/invite/demo","/feed.xml","/_next/data/build/projects.json","/projects/foo/offline/index.html","/projects/foo/manifest.webmanifest","/offline/INDEX.HTML","/maps/terrain/v1/private.json","/maps/terrain/regional-v1/terrain.json/extra","/maps/terrain/unknown/terrain.json"];
for(const path of routes){assert.equal(matches(path),matches(path,prior),path+" coverage changed");assert.equal(matches(path,config,{"next-action":"fixture"}),matches(path,prior,{"next-action":"fixture"}),path+" action coverage changed");}
for(const path of ["/projects","/admin","/auth/recovery/reset","/api/offline/book/genesis","/api/shared-works/demo","/offline/index.html/extra","/manifest.webmanifest/extra"])assert(matches(path),path+" must stay guarded");
console.log(publicAssets.length+" exact public assets and "+routes.length+" unchanged route/neighbor matches using Next's compiled matcher PASS");
