import { projectPassageHref } from "./project-passage";

export type ProjectDestinationId = "reader" | "articles" | "research" | "review" | "overview";
export type ProjectDestination = {
  id: ProjectDestinationId;
  label: string;
  href?: string;
  current?: boolean;
  badge?: number;
  attentionLabel?:string;
};
export type ProjectNavigationGroup = { label: string; destinations: ProjectDestination[] };

export function isResearchResourcePath(pathname:string){
  return pathname.startsWith("/research/")||pathname.startsWith("/search/concordance")||pathname==="/browse/verse-of-the-day"||pathname.startsWith("/offline/");
}
export function isLibraryPath(pathname:string){return pathname==="/library"||pathname.startsWith("/browse")||isResearchResourcePath(pathname);}
export function projectNavigationGroups({slug, pathname, articlesOpen = false, verse, resumeHref, reviewAttention, communityAttention, followingAttention, messageAttention}: {
  slug: string | null; pathname: string; articlesOpen?: boolean; verse?: string | null; mayWrite?: boolean; mayManage?: boolean; canPublish?: boolean; resumeHref?: string | null; reviewAttention?: number|null; messageAttention?: number | null; communityAttention?:number|null; followingAttention?:number|null;
}): ProjectNavigationGroup[] {
  const root = slug ? "/projects/" + encodeURIComponent(slug) : null;
  const sectionRoute=!!root&&pathname.startsWith(root+"/sections/");
  const readerRoute = sectionRoute || (!!root && pathname.startsWith(root + "/commentary/") &&
    /^\/commentary\/[a-z0-9-]+\/[1-9]\d{0,3}$/.test(pathname.slice(root.length)));
  const reader = readerRoute ? pathname : slug ? ((resumeHref?.startsWith(root + "/commentary/")||resumeHref?.startsWith(root+"/sections/")) ? resumeHref : projectPassageHref(slug,"genesis",1)) : undefined;
  const url = reader ? new URL(reader,"https://drashx.com") : null;
  const passage = new URLSearchParams(url?.searchParams);
  if (readerRoute && verse && /^[1-9]\d{0,3}(?:-[1-9]\d{0,3})?$/.test(verse)) passage.set("v", verse);
  passage.delete("intro");
  const readerHref = url ? url.pathname+(passage.size?"?"+passage:"") : undefined;
  const articleHref = root ? root+"/articles" : undefined;
  const editingArticle = !!root && pathname.startsWith(root + "/") && (pathname.includes("/introductions/") || pathname.startsWith(root + "/articles/"));
  const reviewReady=typeof reviewAttention==="number"||typeof communityAttention==="number"||typeof followingAttention==="number"||typeof messageAttention==="number";
  const reviewCount=(reviewAttention??0)+(communityAttention??0)+(followingAttention??0)+(messageAttention??0);
  const attentionLabel=reviewCount>0?["Review",...(reviewAttention?[reviewAttention+" items need review"]:[]),...(communityAttention?[communityAttention+" unread project "+(communityAttention===1?"update":"updates")]:[]),...(followingAttention?[followingAttention+" unread status "+(followingAttention===1?"update":"updates")]:[]),...(messageAttention?[messageAttention+" unread "+(messageAttention===1?"conversation":"conversations")]:[])].join(", "):undefined;
  const primary: ProjectDestination[] = [
    {id:"reader",label:"Editor",href:readerHref,current:readerRoute && !articlesOpen},
    {id:"articles",label:"Articles",href:articleHref,current:!!root && (pathname===root+"/articles" || editingArticle || (readerRoute && articlesOpen))},
    {id:"research",label:"Library",href:"/library",current:isLibraryPath(pathname)||pathname.startsWith("/read")},
    ...(reviewReady?[{id:"review" as const,label:"Review",href:slug?"/review?project="+encodeURIComponent(slug):typeof communityAttention==="number"?"/review/project-updates":typeof followingAttention==="number"?"/review/project-updates?view=following":"/review",current:pathname==="/review"||pathname==="/review/project-updates"||pathname==="/messages"||pathname.startsWith("/messages/"),badge:reviewCount,attentionLabel}]:[]),
    {id:"overview",label:"Projects",href:"/projects",current:pathname==="/projects"||pathname==="/projects/new"||pathname==="/projects/import"||pathname===root},
  ];
  return [{label:"Workspace destinations",destinations:primary}];
}

/** Public marketing pages keep the plain homepage layout, with no workspace rail. */
export const isMarketingPath=(pathname:string)=>pathname==="/"||pathname==="/for"||pathname.startsWith("/for/");
