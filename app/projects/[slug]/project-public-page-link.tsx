import Link from "next/link";
import { Globe2,LockKeyhole } from "lucide-react";
import { publicProjectPath, type ProjectPublicationState } from "@/lib/public-project-publication";

/** Only the explicit public UUID or the neutral placeholder can leave a private
 * workspace. Never derive a shareable route from a private project slug or ID. */
export function resolveProjectPublicPageHref(raw:unknown,publication:ProjectPublicationState|null):string|null{
  if(raw==="/published-projects/private")return raw;
  if(typeof raw==="string"&&raw.startsWith("/published-projects/")&&publicProjectPath(raw.slice("/published-projects/".length))===raw)return raw;
  if(publication?.enabled&&publication.published&&publication.publicId)return publicProjectPath(publication.publicId);
  return null;
}

const style="inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-md-secondary-container px-3 text-xs font-medium text-md-on-secondary-container hover:bg-md-tonal-hover focus-visible:outline-2 focus-visible:outline-focus-ring sm:text-sm";
export function ProjectPublicPageLink({href}:{href:string|null}){
  const privatePreview=href==="/published-projects/private";
  if(!href)return <button type="button" disabled className={style+" cursor-not-allowed opacity-60"} title="Public project page unavailable"><LockKeyhole aria-hidden="true" className="size-3.5 shrink-0"/>View public page</button>;
  const Icon=privatePreview?LockKeyhole:Globe2;
  return <Link href={href} prefetch={false} className={style}><Icon aria-hidden="true" className="size-3.5 shrink-0"/>View public page</Link>;
}
