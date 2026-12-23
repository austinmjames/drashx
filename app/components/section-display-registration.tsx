"use client";
import {useEffect} from "react";
import {registerSectionDisplayOptions} from "./reader-display-options";

export function SectionDisplayRegistration({path,hasOriginal,hasTranslation}:{path:string;hasOriginal:boolean;hasTranslation:boolean}) {
  useEffect(()=>registerSectionDisplayOptions(path,{hasOriginal,hasTranslation}),[path,hasOriginal,hasTranslation]);
  return null;
}
