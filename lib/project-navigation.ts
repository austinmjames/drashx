import { projectPassageHref } from "./project-passage";

export type ProjectDestinationId = "reader" | "articles" | "research" | "library" | "resources" | "notebook" | "overview" | "export";
export type ProjectDestination = {
  id: ProjectDestinationId;
  label: string;
  href?: string;
  current?: boolean;
  group?: "research";
};
export type ProjectNavigationGroup = { label: string; destinations: ProjectDestination[] };

export function projectNavigationGroups({slug, pathname, articlesOpen = false, verse, mayWrite, canPublish}: {
  slug: string; pathname: string; articlesOpen?: boolean; verse?: string | null; mayWrite: boolean; mayManage: boolean; canPublish: boolean;
}): ProjectNavigationGroup[] {
  const root = "/projects/" + encodeURIComponent(slug);
  const readerRoute = pathname.startsWith(root + "/commentary/") &&
    /^\/commentary\/[a-z0-9-]+\/[1-9]\d{0,3}$/.test(pathname.slice(root.length));
  const reader = readerRoute ? pathname : projectPassageHref(slug,"genesis",1);
  const passage = new URLSearchParams();
  if (readerRoute && verse && /^[1-9]\d{0,3}(?:-[1-9]\d{0,3})?$/.test(verse)) passage.set("v", verse);
  const readerHref = passage.size ? reader+"?"+passage : reader;
  passage.set("intro", "project");
  const editingArticle = pathname.includes("/introductions/") || pathname.startsWith(root + "/articles/");
  const primary: ProjectDestination[] = [
    {id:"reader",label:"Editor",href:readerHref,current:readerRoute && !articlesOpen},
    {id:"articles",label:"Articles",href:reader+"?"+passage,current:editingArticle || (readerRoute && articlesOpen)},
    {id:"research",label:"Research",group:"research"},
    {id:"overview",label:"Project",href:root,current:pathname===root},
  ];
  if (canPublish) primary.push({id:"export",label:"Export",href:root+"/export",current:pathname===root+"/export"});
  const research: ProjectDestination[] = [
    {id:"library",label:"Texts",href:"/browse"},
    {id:"resources",label:"Resources"},
  ];
  if (mayWrite) research.push({id:"notebook",label:"Notebook"});
  return [{label:"Project destinations",destinations:primary},{label:"Research",destinations:research}];
}
