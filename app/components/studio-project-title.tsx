"use client";

import { createContext, useContext } from "react";
import { usePathname } from "next/navigation";
import type { ReaderProject } from "@/lib/project-passage";
import { ProjectContextControl } from "./workspace-project-context";

export const StudioProjectTitle=createContext<{selected:ReaderProject;projects:readonly ReaderProject[];resumeSlug:string|null;resumeHref:string|null}|undefined>(undefined);

/** Uses the same project menu when the mobile sheet covers the header. */
export function StudioProjectSwitcher({compact=false}:{compact?:boolean}={}){
 const context=useContext(StudioProjectTitle),pathname=usePathname()??"";
 if(!context)return null;
 return <ProjectContextControl {...context} pathname={pathname} variant="pane" compact={compact}/>;
}
