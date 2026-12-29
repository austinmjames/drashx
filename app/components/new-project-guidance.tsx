import {GuardedWorkspaceLink} from "./guarded-workspace-link";

/** Shown only on a newly created project, not on ordinary visits. No invitation is sent here. */
export function NewProjectGuidance({slug,reader=false}:{slug:string;reader?:boolean}){
 return <div className="flex min-w-0 flex-wrap items-center gap-x-2 text-sm text-fg-secondary">
  <span>{reader?"Select a verse to add commentary.":"Choose a book in Resources to start writing."}</span>
  <GuardedWorkspaceLink href={`/projects/${encodeURIComponent(slug)}?tab=people&openInvite=1#project-invites`} prefetch={false} className="inline-flex min-h-11 items-center text-md-primary underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Invite collaborators</GuardedWorkspaceLink>
 </div>;
}
