import { currentProjectInvitationCount } from "@/lib/project-invite-delivery";
import { CircleUserRound, LibraryBig } from "lucide-react";
import { GuardedWorkspaceLink } from "./guarded-workspace-link";
import { MobileHeaderActions } from "./mobile-header-actions";
import { MobileNavigation } from "./mobile-navigation";
import { DxMonogram } from "./dx-monogram";
import Link from "next/link";
import { ProfileMenu } from "@/app/components/profile-menu";
import { SiteHeaderFrame } from "./site-header-frame";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReaderHeaderOptions } from "@/app/components/reader-options";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentUser } from "@/lib/supabase/server";
import { currentProjectResume, projectResumeCookie } from "@/lib/project-resume";
import { headers } from "next/headers";
import { WorkspaceProjectHeader } from "./workspace-project-context";
import { currentReaderProjects } from "@/lib/reader-projects";
import { publicBooks } from "@/lib/scripture";

export async function SiteHeader() {
  const chapters = Object.fromEntries(publicBooks().map(book => [book.slug, book.chapters]));
  const [account, projects,{user},resume,requestHeaders,invitationCount] = await Promise.all([loadAccountShell(), currentReaderProjects(),currentUser(),currentProjectResume(),headers(),currentProjectInvitationCount()]);

  const numberingByProject = Object.fromEntries(projects.map(p => [p.slug, p.numbering ?? "hebrew"] as const));

  return (
    <>
      <SiteHeaderFrame initialPath={requestHeaders.get("x-drashx-navigation-path")??"/"}>
        <SiteHeaderSize />
        <div className={`dx-site-header-frame mx-auto flex min-h-16 w-full items-center gap-1 px-2 py-2 sm:gap-3 md:px-6 ${user?"max-w-none":"max-w-6xl"}`}>
          <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <DxMonogram className="h-6 w-9" />
          </Link>
          {account.signedIn && <nav aria-label="Workspace destinations" data-site-only-navigation className="hidden shrink-0 items-center gap-1 xl:flex">
            <GuardedWorkspaceLink href="/" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring" prefetch={false}>Read</GuardedWorkspaceLink>
            <GuardedWorkspaceLink href="/projects" className="inline-flex min-h-11 items-center rounded-full px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-focus-ring" prefetch={false}>Projects</GuardedWorkspaceLink>
          </nav>}
          <div className="min-w-0 flex-1"><ReferenceSearch naming={account.readerNaming} chapters={chapters} numberingByProject={numberingByProject} /></div>
          <nav aria-label="Top navigation" data-header-navigation className="flex shrink-0 items-center gap-1">
            {user&&<WorkspaceProjectHeader invitationCount={invitationCount} projects={projects} resumeSlug={resume?.project.slug??null} resumeHref={resume?.href??null} storageKey={projectResumeCookie(user.id)+":rail"} initialPath={requestHeaders.get("x-drashx-navigation-path")??"/"}/>}
            <GuardedWorkspaceLink href="/browse" prefetch={false} data-site-only-navigation aria-label="Browse scripture library" title="Scripture library"
              className="hidden min-h-11 min-w-11 items-center justify-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring md:inline-flex">
              <LibraryBig className="size-5" aria-hidden="true" />
            </GuardedWorkspaceLink>
            <MobileNavigation placement="project-header" naming={account.readerNaming} signedIn={account.signedIn} chapters={chapters} numberingByProject={numberingByProject} />
            <ReaderHeaderOptions />
            {account.signedIn && <MobileHeaderActions chapters={chapters} />}
            <div data-site-only-navigation className="hidden md:block">
              {account.signedIn ? <ProfileMenu fullName={account.fullName} avatar={account.avatar} />
              : <Link href="/login" aria-label="Log in" title="Log in" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                  <CircleUserRound className="size-5" aria-hidden="true" strokeWidth={1.5} />
                </Link>}
            </div>
          </nav>
        </div>
      </SiteHeaderFrame>
    </>
  );
}
