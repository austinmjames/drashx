import Link from "next/link";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export async function SiteHeader() {
  const configured = supabaseEnv().configured;
  const { user } = configured ? await currentUser() : { user: null };

  return (
    <header className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4 px-6 py-4">
        <Link href="/" className="text-sm tracking-[0.18em]">
          DRASHX
        </Link>
        <nav className="flex items-center gap-4 text-sm">
          {user ? (
            <>
              <Link href="/projects">Projects</Link>
              <span className="hidden text-zinc-500 sm:inline">{user.email}</span>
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
