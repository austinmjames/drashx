"use client";
import { usePathname } from "next/navigation";
import { useSyncExternalStore, type ReactNode } from "react";
import { showWorkspaceFooter } from "@/lib/workspace-footer";
const subscribe=()=>()=>{};
const hydrated=()=>true;
const preHydration=()=>false;
/** Match the request's initial presentation, then follow client-side navigation. */
export function WorkspaceFooter({signedIn,initialPath,children}:{signedIn:boolean;initialPath:string;children:ReactNode}){
 const route=usePathname();const ready=useSyncExternalStore(subscribe,hydrated,preHydration);
 return showWorkspaceFooter(ready?route??initialPath:initialPath,signedIn)?children:null;
}
