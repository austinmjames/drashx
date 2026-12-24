import { PendingRouteLink } from "@/app/components/pending-route-link";
import { actionButtonClass } from "@/app/components/action-button";
import { Globe } from "lucide-react";
import { publicProjectPath, type ProjectPublicationState } from "@/lib/public-project-publication";

/** Only the explicit public UUID or the neutral placeholder can leave a private
 * workspace. Never derive a shareable route from a private project slug or ID. */
export function resolveProjectPublicPageHref(raw:unknown,publication:ProjectPublicationState|null):string|null{
  if(raw==="/published-projects/private")return raw;
  if(typeof raw==="string"&&raw.startsWith("/published-projects/")&&publicProjectPath(raw.slice("/published-projects/".length))===raw)return raw;
  if(publication?.enabled&&publication.published&&publication.publicId)return publicProjectPath(publication.publicId);
  return null;
}

const style=actionButtonClass("tonal")+" shrink-0";
export function ProjectPublicPageLink({href}:{href:string|null}){
  // A private project has nothing to view, so offer no link to a placeholder.
  if(!href||href==="/published-projects/private")return null;
  return <PendingRouteLink href={href} prefetch={false} className={style}><Globe aria-hidden="true" className="size-4 shrink-0"/>View public page</PendingRouteLink>;
}
