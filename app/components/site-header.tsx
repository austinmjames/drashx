import { BookOpen, FolderOpen, LibraryBig, LogIn, UserPlus } from "lucide-react";
import { MobileNavigation } from "./mobile-navigation";
import { DxMonogram } from "./dx-monogram";
import Link from "next/link";
import { ProfileMenu } from "@/app/components/profile-menu";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentLibrary } from "@/lib/library-session";

const navLink = "inline-flex min-h-11 min-w-11 shrink-0 flex-col items-center justify-center gap-0.5 rounded-xl px-2 text-[11px] leading-tight font-medium lg:flex-row lg:gap-1.5 lg:rounded-full lg:text-sm text-fg-primary hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export async function SiteHeader() {
  const account = await loadAccountShell();
  const library = await currentLibrary();

  return (
    <>
    <header className="sticky top-0 z-30 pt-[env(safe-area-inset-top)] md:pt-0 border-b border-border-subtle bg-canvas supports-backdrop-filter:bg-canvas/90 supports-backdrop-filter:backdrop-blur-md [@media(prefers-reduced-transparency:reduce)]:bg-canvas [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
      <SiteHeaderSize />
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 md:px-6 md:py-3">
        <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><DxMonogram className="h-6 w-9" /></Link>
        <nav aria-label="Main navigation" className="hidden min-w-0 flex-wrap items-center justify-end gap-x-3 text-sm md:order-3 md:flex">
          <Link href="/browse" aria-label="Library" className={navLink}>
              <LibraryBig aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span>Library</span>
          </Link>
          <Link href="/read/genesis/1" aria-label="Read" className={navLink}>
              <BookOpen aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span>Read</span>
          </Link>
          {account.signedIn ? (
            <>
              <Link href="/projects" aria-label="Projects" className={navLink}>
              <FolderOpen aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span>Projects</span>
              </Link>
              <ProfileMenu fullName={account.fullName} email={account.email} />
            </>
          ) : (
            <>
              <Link href="/login" aria-label="Log in" className={navLink}>
              <LogIn aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span>Log in</span>
              </Link>
              <Link href="/register" aria-label="Register" className={navLink}>
              <UserPlus aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span>Register</span>
              </Link>
            </>
          )}
        </nav>
        <div className="order-2 min-w-0 flex-1 md:w-auto">
          <ReferenceSearch librarySlugs={library.bookSlugs} signedIn={library.signedIn} />
        </div>
      </div>
    </header>
    <MobileNavigation signedIn={account.signedIn} />
    </>
  );
}
