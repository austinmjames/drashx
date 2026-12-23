import { projectPassageHref } from "./project-passage";

export type ProjectDestinationId = "reader" | "articles" | "research" | "review" | "texts" | "resources" | "notebook" | "overview" | "export";
export type ProjectDestination = {
  id: ProjectDestinationId;
  label: string;
  href?: string;
  current?: boolean;
  group?: "research";
  badge?: number;
  attentionLabel?:string;
};
export type ProjectNavigationGroup = { label: string; destinations: ProjectDestination[] };

export function isResearchResourcePath(pathname:string){
  return pathname==="/research/resources"||pathname.startsWith("/research/people-places")||pathname.startsWith("/research/maps-timelines")||pathname.startsWith("/search/concordance")||pathname==="/browse/verse-of-the-day"||pathname.startsWith("/offline/");
}
export function projectNavigationGroups({slug, pathname, articlesOpen = false, verse, canPublish, resumeHref, reviewAttention, communityAttention}: {
  slug: string | null; pathname: string; articlesOpen?: boolean; verse?: string | null; mayWrite?: boolean; mayManage?: boolean; canPublish: boolean; resumeHref?: string | null; reviewAttention?: number|null; communityAttention?:number|null;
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
  const reviewReady=typeof reviewAttention==="number"||typeof communityAttention==="number";
  const reviewCount=(reviewAttention??0)+(communityAttention??0);
  const attentionLabel=reviewCount>0?["Review",...(reviewAttention?[reviewAttention+" items need review"]:[]),...(communityAttention?[communityAttention+" unread project "+(communityAttention===1?"update":"updates")]:[])].join(", "):undefined;
  const primary: ProjectDestination[] = [
    {id:"reader",label:"Editor",href:readerHref,current:readerRoute && !articlesOpen},
    {id:"articles",label:"Articles",href:articleHref,current:!!root && (pathname===root+"/articles" || editingArticle || (readerRoute && articlesOpen))},
    {id:"research",label:"Research",group:"research",current:pathname.startsWith("/browse")||pathname.startsWith("/read")||pathname.startsWith("/research/")||isResearchResourcePath(pathname)},
    ...(reviewReady?[{id:"review" as const,label:"Review",href:slug?"/review?project="+encodeURIComponent(slug):typeof communityAttention==="number"?"/review/project-updates":"/review",current:pathname==="/review"||pathname==="/review/project-updates",badge:reviewCount,attentionLabel}]:[]),
    {id:"overview",label:"Projects",href:"/projects",current:pathname==="/projects"||pathname==="/projects/new"||pathname===root},
    {id:"export",label:"Export",href:root&&canPublish ? root+"/export" : undefined,current:!!root&&pathname===root+"/export"},
  ];
  const research: ProjectDestination[] = [
    {id:"texts",label:"Texts",href:"/browse",current:!isResearchResourcePath(pathname)&&(pathname.startsWith("/browse")||pathname.startsWith("/read"))},
    {id:"resources",label:"Resources",href:"/research/resources",current:isResearchResourcePath(pathname)},
    {id:"notebook",label:"Notebook"},
  ];
  return [{label:"Workspace destinations",destinations:primary},{label:"Research",destinations:research}];
}
