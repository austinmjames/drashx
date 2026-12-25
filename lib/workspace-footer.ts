/** Marketing/footer links are still visible to anonymous visitors and on public-facing pages.
 * A signed-in workspace has persistent navigation and dedicated Help/Legal settings. */
const workspaceRoots=["/projects","/review","/messages","/profile","/settings","/account","/research","/library","/search/concordance","/export","/browse","/read","/people","/admin"] as const;
export function showWorkspaceFooter(pathname:string,signedIn:boolean){
 if(!signedIn||pathname==="/account/details"||pathname.startsWith("/account/details/"))return true;
 return !workspaceRoots.some(root=>pathname===root||pathname.startsWith(root+"/"));
}
