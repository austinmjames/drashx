import { CircleUserRound } from "lucide-react";
import { MobileNavigation } from "./mobile-navigation";
import { DxMonogram } from "./dx-monogram";
import Link from "next/link";
import { ProfileMenu } from "@/app/components/profile-menu";
import { ProjectPassagePicker } from "@/app/components/project-passage-picker";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReaderHeaderOptions } from "@/app/components/reader-options";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentReaderProjects } from "@/lib/reader-projects";
import { publicBooks } from "@/lib/scripture";

export async function SiteHeader() {
  const chapters = Object.fromEntries(publicBooks().map(book => [book.slug, book.chapters]));
  const [account, projects] = await Promise.all([loadAccountShell(), currentReaderProjects()]);

  const numberingByProject = Object.fromEntries(projects.map(p => [p.slug, p.numbering ?? "hebrew"] as const));

  return (
    <>
      <header className="sticky top-0 z-30 bg-md-surface-container pt-[env(safe-area-inset-top)] md:pt-0">
        <SiteHeaderSize />
        <div className="dx-site-header-frame mx-auto flex min-h-16 w-full max-w-6xl items-center gap-1 px-2 py-2 sm:gap-3 md:px-6">
          <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
            <DxMonogram className="h-6 w-9" />
          </Link>
          <div className="min-w-0 flex-1"><ReferenceSearch naming={account.readerNaming} chapters={chapters} numberingByProject={numberingByProject} /></div>
          <nav aria-label="Top navigation" className="flex shrink-0 items-center gap-1">
            <ReaderHeaderOptions />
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
      <MobileNavigation naming={account.readerNaming} signedIn={account.signedIn} chapters={chapters} numberingByProject={numberingByProject} />
    </>
  );
}
