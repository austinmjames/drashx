import Link from "next/link";
import { ReferenceSearch } from "@/app/components/reference-search";
import { currentLibrary } from "@/lib/library-session";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export async function SiteHeader() {
  const configured = supabaseEnv().configured;
  const { user } = configured ? await currentUser() : { user: null };
  const library = await currentLibrary();

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 md:px-6">
        <Link href="/" className="inline-flex min-h-11 shrink-0 items-center text-sm tracking-[0.18em]">
          DRASHX
        </Link>
        <nav className="order-2 flex min-w-0 flex-1 flex-wrap items-center justify-end gap-x-3 text-sm md:order-3 md:flex-none">
          <Link href="/browse" className="inline-flex min-h-11 items-center">
            Library
          </Link>
          <Link href="/read/genesis/1" className="inline-flex min-h-11 items-center">
            Read
          </Link>
          {user ? (
            <>
              <Link href="/projects" className="inline-flex min-h-11 items-center">
                Projects
              </Link>
              <span className="hidden text-zinc-500 lg:inline">{user.email}</span>
              <form action="/auth/sign-out" method="post">
                <button type="submit" className="inline-flex min-h-11 items-center">
                  Log out
                </button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login" className="inline-flex min-h-11 items-center">
                Log in
              </Link>
              <Link href="/register" className="inline-flex min-h-11 items-center">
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
