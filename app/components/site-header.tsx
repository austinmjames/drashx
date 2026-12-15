import { BookOpen, FolderOpen, LibraryBig, LogIn, UserPlus } from "lucide-react";
import { DxMonogram } from "./dx-monogram";
import Link from "next/link";
import { ProfileMenu } from "@/app/components/profile-menu";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentLibrary } from "@/lib/library-session";

const navLink = "inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-full px-2 text-sm font-medium text-fg-primary hover:bg-surface-elevated focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring";

export async function SiteHeader() {
  const account = await loadAccountShell();
  const library = await currentLibrary();

  return (
    <header className="sticky top-0 z-30 border-b border-border-subtle bg-canvas supports-backdrop-filter:bg-canvas/90 supports-backdrop-filter:backdrop-blur-md [@media(prefers-reduced-transparency:reduce)]:bg-canvas [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
      <SiteHeaderSize />
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-6">
        <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring"><DxMonogram className="h-6 w-9" /></Link>
        <nav aria-label="Main navigation" className="order-2 flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-2 text-sm md:order-3 md:flex-none md:gap-x-3">
          <Link href="/browse" aria-label="Library" className={navLink}>
              <LibraryBig aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span className="hidden lg:inline">Library</span>
          </Link>
          <Link href="/read/genesis/1" aria-label="Read" className={navLink}>
              <BookOpen aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span className="hidden lg:inline">Read</span>
          </Link>
          {account.signedIn ? (
            <>
              <Link href="/projects" aria-label="Projects" className={navLink}>
              <FolderOpen aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span className="hidden lg:inline">Projects</span>
              </Link>
              <ProfileMenu fullName={account.fullName} email={account.email} />
            </>
          ) : (
            <>
              <Link href="/login" aria-label="Log in" className={navLink}>
              <LogIn aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span className="hidden lg:inline">Log in</span>
              </Link>
              <Link href="/register" aria-label="Register" className={navLink}>
              <UserPlus aria-hidden="true" className="size-[18px]" strokeWidth={1.65} /><span className="hidden lg:inline">Register</span>
              </Link>
            </>
          )}
        </nav>
        <div className="order-3 w-full min-w-0 md:order-2 md:w-auto md:flex-1">
          <ReferenceSearch librarySlugs={library.bookSlugs} signedIn={library.signedIn} />
        </div>
      </div>
    </header>
  );
}
