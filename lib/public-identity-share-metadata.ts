import type { Metadata } from "next";
import { homeShareImage, shareVersion, type IdentityShare } from "./public-identity-share";
import { publicMetadata } from "./public-seo";

export function identityShareMetadata(kind:"profile"|"project",share:IdentityShare|null):Metadata {
  if(!share){
    const title=kind==="profile"?"Public profile · DrashX":"Private project · DrashX";
    return {...publicMetadata(title,"Explore Scripture research and writing on DrashX.","/",homeShareImage,"DrashX Scripture research and writing"),robots:{index:false,follow:kind==="profile"}};
  }
  const label=kind==="profile"?"profile":"project";
  return {...publicMetadata(`${share.title} · DrashX`,share.description,share.path,`${share.path}/card.png?v=${shareVersion}`,`${share.title} · Public ${label} on DrashX`),robots:{index:kind==="project",follow:true}};
}
