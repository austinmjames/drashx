import Link from "next/link";
import { DxMonogram } from "@/app/components/dx-monogram";
import { ProfileMenu } from "@/app/components/profile-menu";
import { SiteHeaderSize } from "@/app/components/site-header-size";
import { ReferenceSearch } from "@/app/components/reference-search";
import { loadAccountShell } from "@/lib/account-shell";
import { currentLibrary } from "@/lib/library-session";

export async function SiteHeader() {
  const account = await loadAccountShell();
  const library = await currentLibrary();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <SiteHeaderSize />
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-6">
        <Link href="/" aria-label="DrashX home" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center px-1.5 text-fg-primary">
          <DxMonogram />
        </Link>
        <nav className="order-2 flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-2 text-sm md:order-3 md:flex-none md:gap-x-3">
          <Link href="/browse" className="inline-flex min-h-11 min-w-11 items-center justify-center">
            Library
          </Link>
          <Link href="/read/genesis/1" className="inline-flex min-h-11 min-w-11 items-center justify-center">
            Read
          </Link>
          {account.signedIn ? (
            <>
              <Link href="/projects" className="inline-flex min-h-11 min-w-11 items-center justify-center">
                Projects
              </Link>
              <ProfileMenu fullName={account.fullName} email={account.email} />
            </>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-11 min-w-11 items-center justify-center">
                Log in
              </Link>
              <Link href="/register" className="inline-flex min-h-11 min-w-11 items-center justify-center">
                Register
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
