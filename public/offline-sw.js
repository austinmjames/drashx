/* The worker stores only an explicitly enumerated, public static shell.
 * No project routes, auth responses, account pages, HTML/RSC navigation,
 * API responses, POSTs or user payloads are ever cached by this worker.
 * Book downloads are written explicitly to a separate public IndexedDB. */
"use strict";
const shellPrefix="drashx-public-offline-shell-";
const shellCache=shellPrefix+"v49571cd5dbf75c11";
const fallback="/offline/index.html";
const assets=new Map([
  [fallback,"text/html"],
  ["/offline/theme.js","javascript"],
  ["/offline/tokens.css","text/css"],
  ["/offline/reader.css","text/css"],
  ["/offline/public-data.js","javascript"],
  ["/offline/reader.js","javascript"],
  ["/offline/fonts/hebrew.woff2","font/woff2"],
  ["/offline/fonts/greek.woff2","font/woff2"],
  ["/offline/fonts/greek-ext.woff2","font/woff2"],
  ["/offline/fonts/LICENSE-hebrew.txt","text/plain"],
  ["/offline/fonts/LICENSE-greek.txt","text/plain"],
  ["/brand/dx-app-192.png","image/png"],
  ["/brand/dx-app-512.png","image/png"],
  ["/manifest.webmanifest","application/manifest+json"],
]);
async function publicAsset(path,type){
  const response=await fetch(path,{credentials:"omit",redirect:"error",cache:"reload"});
  if(!response.ok||response.redirected||new URL(response.url).origin!==self.location.origin||
    new URL(response.url).pathname!==path||!response.headers.get("content-type")?.includes(type))throw Error("Invalid public shell asset: "+path);
  return response;
}
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    // Validate every asset before publishing this version. Partial installs
    // must never claim control or clear a previous working version.
    const fetched=await Promise.all([...assets].map(async([path,type])=>[path,await publicAsset(path,type)]));
    const existed=await caches.has(shellCache);
    const cache=await caches.open(shellCache);
    try{await Promise.all(fetched.map(([path,response])=>cache.put(path,response)));}
    catch(err){if(!existed)await caches.delete(shellCache);throw err;}
    await self.skipWaiting();
  })());
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for(const key of await caches.keys())if(key.startsWith(shellPrefix)&&key!==shellCache)await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  const request=event.request,url=new URL(request.url);
  if(request.method!=="GET"||url.origin!==self.location.origin)return;
  // Only exact static resource names; query-bearing requests are never cached.
  if(!url.search&&assets.has(url.pathname)){
    event.respondWith((async()=>{
      const cache=await caches.open(shellCache);
      return await cache.match(url.pathname)||publicAsset(url.pathname,assets.get(url.pathname));
    })());return;
  }
  // Network-first public opening route, never cache its response: it may
  // redirect to a signed-in project. Offline fallback contains public text only.
  if(request.mode==="navigate"&&(url.pathname==="/"||/^\/read\/[a-z0-9-]+\/[1-9][0-9]*\/?$/.test(url.pathname))){
    event.respondWith(fetch(request).catch(async()=>{
      const cache=await caches.open(shellCache);
      return await cache.match(fallback)||Response.error();
    }));
  }
});
