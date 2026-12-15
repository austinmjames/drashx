import { CircleUserRound } from "lucide-react";
import { MobileNavigation } from "./mobile-navigation";
import { DxMonogram } from "./dx-monogram";
import Link from "next/link";
import { ProfileMenu } from "@/app/components/profile-menu";
import { ProjectPassagePicker } from "@/app/components/project-passage-picker";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentReaderProjects } from "@/lib/reader-projects";

export async function SiteHeader() {
  const [account, projects] = await Promise.all([loadAccountShell(), currentReaderProjects()]);

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas pt-[env(safe-area-inset-top)] supports-backdrop-filter:bg-canvas/90 supports-backdrop-filter:backdrop-blur-md md:pt-0 [@media(prefers-reduced-transparency:reduce)]:bg-canvas [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
        <SiteHeaderSize />
        <div className="mx-auto flex w-full max-w-6xl items-center gap-2 px-3 py-2 sm:gap-3 md:px-6 md:py-3">
          <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <DxMonogram className="h-6 w-9" />
          </Link>
          <div className="min-w-0 flex-1"><ReferenceSearch /></div>
          <nav aria-label="Top navigation" className="flex shrink-0 items-center gap-1">
            <ProjectPassagePicker projects={projects} />
            <div className="hidden md:block">
              {account.signedIn ? <ProfileMenu fullName={account.fullName} email={account.email} />
              : <Link href="/login" aria-label="Log in" title="Log in" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                  <CircleUserRound className="size-5" aria-hidden="true" strokeWidth={1.5} />
                </Link>}
            </div>
          </nav>
        </div>
      </header>
      <MobileNavigation signedIn={account.signedIn} />
    </>
  );
}
