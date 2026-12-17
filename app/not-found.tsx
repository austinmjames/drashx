import Link from "next/link";
import { BookOpen, House } from "lucide-react";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";

export default function NotFound() {
  return (
    <main id="main" tabIndex={-1} className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-6 px-4 py-12 sm:px-6 sm:py-20">
      <div className="grid gap-3 rounded-3xl bg-md-surface-container p-6 sm:p-9">
        <p className="text-sm font-semibold text-fg-secondary">Page not found</p>
        <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">We couldn’t find that page</h1>
        <p className="max-w-prose leading-relaxed text-fg-secondary">The address may have changed, or the page may not be available.</p>
        <nav aria-label="Find your way" className="mt-2 flex flex-wrap items-center gap-3">
          <Link href="/" className={accountButtonClass}><House aria-hidden="true" className="size-4" /> DrashX home</Link>
          <Link href="/browse" className={accountSecondaryButtonClass}><BookOpen aria-hidden="true" className="size-4" /> Browse texts</Link>
        </nav>
      </div>
    </main>
  );
}
