"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useWorkspaceProject, type ContextProps } from "@/app/components/workspace-project-context";
import { reviewHref, type ReviewMode } from "@/lib/personal-review";
/** Legacy, unscoped links resolve to the same active project as the main selector, not a mixed feed. */
export function ReviewScopeRedirect(props: ContextProps & {mode: ReviewMode}) {
 const router=useRouter();
 const {selected,ready}=useWorkspaceProject(props);
 useEffect(()=>{if(ready&&selected)router.replace(reviewHref({mode:props.mode,project:selected.slug}));},[ready,selected,router,props.mode]);
 return <p className="mt-4 text-sm text-fg-secondary" role="status">Opening your active project’s review queue…</p>;
}
