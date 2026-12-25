"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkspaceProject, type ContextProps } from "@/app/components/workspace-project-context";
import { Skeleton } from "@/app/components/skeleton";
import { reviewHref, type ReviewMode } from "@/lib/personal-review";
/** Legacy, unscoped links resolve to the same active project as the main selector, not a mixed feed. */
export function ReviewScopeRedirect(props: ContextProps & {mode: ReviewMode}) {
 const router=useRouter();
 const {selected,ready}=useWorkspaceProject(props);
 useEffect(()=>{if(ready&&selected)router.replace(reviewHref({mode:props.mode,project:selected.slug}));},[ready,selected,router,props.mode]);
 return <div role="status" aria-label="Opening the review queue" className="mt-4 grid gap-3"><Skeleton className="h-12 w-full !rounded-full"/><Skeleton className="h-20 w-full"/><Skeleton className="h-20 w-full"/></div>;
}
