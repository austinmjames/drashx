import { clipShareText } from "./public-work-sharing";
import { isPublishedProfile, publishedPreview } from "./public-profile";
import type { PublishedProject } from "./public-project-publication";
import type { Avatar } from "./avatar";
import type { ProjectBadgeStyle } from "./project-badge";
import { publicProjectPreview } from "./public-project-preview";

export const shareVersion = "4";
// Home artwork may change without invalidating existing public identity cards.
export const homeShareVersion = "5";
export const homeShareHeading = "Turn biblical notes into publishable books";
export const homeShareSubheading = "Research. Collaborate. Create.";
export const homeShareAlt = `${homeShareHeading}. ${homeShareSubheading}`;
export const homeShareImage = `/share/home-v${homeShareVersion}.png`;
export const homeTitle = "DrashX | Research Scripture, Collaborate & Write Books";
export const homeDescription = "Study Scripture, collaborate on translations and commentary, and turn your writing into a print-ready book.";

export type IdentityShare = {kind:"profile"|"project";title:string;description:string;detail:string;path:string;avatar?:Avatar;photo?:string;badge?:ProjectBadgeStyle|null};
export const isShareHandle=(handle:string)=>/^[a-z][a-z0-9-]{2,29}$/.test(handle);

/** The anonymous exact-handle search is an independent positive discoverability proof.
 * A readable direct-link profile is not necessarily publicly discoverable. Both RPCs
 * must agree, including the name; failures, unlisted profiles and aliases stay generic. */
export function profileShare(handle:string,raw:unknown,search:unknown):IdentityShare|null {
  if(!isShareHandle(handle)||!isPublishedProfile(raw)||raw.handle!==handle||!Array.isArray(search)||!search.some(row=>row&&row.handle===handle&&row.public_name===raw.public_name))return null;
  const preview=publishedPreview(raw);
  const title=clipShareText(preview.name,100)||"Public profile";
  return {kind:"profile",title,description:clipShareText(preview.bio,180)||"Explore this Scripture researcher’s public profile on DrashX.",detail:`@${handle}`,path:`/people/${handle}`,
    ...(preview.avatar?{avatar:preview.avatar}:{}),...(!preview.avatar&&preview.photoVisible&&preview.image?.startsWith("data:image/webp;base64,")&&preview.image.length<=500_000?{photo:preview.image}:{})};
}
export function projectShare(project:PublishedProject|null):IdentityShare|null {
  if(!project)return null;
  return {kind:"project",...publicProjectPreview(project.title,project.about),detail:"",path:`/published-projects/${project.publicId}`,badge:project.badge};
}
