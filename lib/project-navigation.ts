import {projectPassageHref} from "./project-passage";

export type ProjectDestination = {
  id: string;
  label: string;
  href?: string;
  current?: boolean;
};
export type ProjectNavigationGroup = { label: string; destinations: ProjectDestination[] };

export function projectNavigationGroups({slug, pathname, articlesOpen = false, verse, mayWrite, mayManage, canPublish}: {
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
  return [
    {label:"Write", destinations:[
      {id:"reader",label:"Reader",href:readerHref,current:readerRoute && !articlesOpen},
      {id:"articles",label:"Articles",href:reader+"?"+passage,current:editingArticle || (readerRoute && articlesOpen)},
      ...(mayWrite ? [{id:"history",label:"Revision history"}] : []),
    ]},
    {label:"Research", destinations:[
      {id:"library",label:"Scripture library",href:"/browse"},
      {id:"resources",label:"Resource browser"},
      ...(mayWrite ? [{id:"notebook",label:"My private notebook"}] : []),
    ]},
    {label:"Manage", destinations:[
      {id:"overview",label:"Project overview",href:root,current:pathname===root},
      {id:"people",label:"People",href:root+"#project-people"},
      ...(mayManage ? [{id:"ownership",label:"Ownership transfer"}] : []),
    ]},
    ...(canPublish ? [{label:"Publish",destinations:[
      {id:"export",label:"Export and preview",href:root+"/export",current:pathname===root+"/export"},
      {id:"editions",label:"Published editions"},
    ]}] : []),
  ];
}
