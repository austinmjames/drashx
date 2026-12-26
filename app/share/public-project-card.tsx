import {identityCardImage} from "./identity-card-image";
import type {ProjectBadgeStyle} from "@/lib/project-badge";
import {publicProjectPreview} from "@/lib/public-project-preview";
/** Compatibility with the existing native project-artwork regression. */
export function publicProjectPreviewImage(title:string,badge:ProjectBadgeStyle|null){
 return identityCardImage({kind:"project",...publicProjectPreview(title,""),badge,path:"",detail:""});
}
