import Link from "next/link";
import { ReferenceSearch } from "@/app/components/reference-search";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export async function SiteHeader() {
  const configured = supabaseEnv().configured;
  const { user } = configured ? await currentUser() : { user: null };

  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/95">
      <div className="mx-auto flex w-full max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="shrink-0 text-sm tracking-[0.18em]">
          DRASHX
        </Link>
        <ReferenceSearch />
        <nav className="flex shrink-0 items-center gap-3 text-sm">
          <Link href="/read/genesis/1">Read</Link>
          {user ? (
            <>
              <Link href="/projects">Projects</Link>
              <span className="hidden text-zinc-500 lg:inline">{user.email}</span>
              <form action="/auth/sign-out" method="post">
                <button type="submit">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link href="/login">Log in</Link>
              <Link href="/register">Register</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
