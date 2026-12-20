import { Suspense, type ReactNode } from "react";
import { Skeleton } from "@/app/components/skeleton";
import { loadAccountShell } from "@/lib/account-shell";
import { currentUser } from "@/lib/supabase/server";
import { loadProjectMembership } from "@/lib/project-membership";
import { projectAccessFor } from "@/lib/project-access";
import { ProjectNavigation } from "./project-navigation";

export default function ProjectLayout({ params, children }: {
  params:Promise<{slug:string}>; children:ReactNode;
}) {
  return <Suspense fallback={<div aria-busy="true" className="mx-auto grid min-w-0 w-full max-w-6xl gap-4 p-5"><Skeleton className="h-11 w-48"/><Skeleton className="h-44 w-full"/></div>}>
    <AuthorizedProjectNavigation params={params}>{children}</AuthorizedProjectNavigation>
  </Suspense>;
}

async function AuthorizedProjectNavigation({params,children}:{
  params:Promise<{slug:string}>; children:ReactNode;
}) {
  const [{slug},{supabase,user}] = await Promise.all([params,currentUser()]);
  const bare = () => <div className="flex min-w-0 flex-1 flex-col">{children}</div>;
  if (!supabase || !user) return bare();
  const {data:project} = await supabase.from("projects").select("id,slug,title").eq("slug",slug).maybeSingle();
  if (!project) return bare();
  const {membership} = await loadProjectMembership(supabase,project.id,user.id);
  if (!membership) return bare();
  // Record the same authorization the project pages require before changing shell navigation.
  if (!membership) return bare();
  const access = projectAccessFor(membership);
  const account = await loadAccountShell();
  return <ProjectNavigation slug={project.slug} title={project.title}
    mayWrite={access.allows("add_commentary") || access.allows("edit_translation")}
    mayManage={access.isOwner} canPublish account={{fullName: account.fullName, email: account.email}}>{children}</ProjectNavigation>;
}
