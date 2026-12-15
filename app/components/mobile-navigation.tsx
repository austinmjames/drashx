"use client";

import { BookOpen, FolderOpen, House, LibraryBig, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MobileNavigation({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname() ?? "";
  const routes = [
    { label: "Home", href: "/", match: ["/"], icon: House },
    { label: "Library", href: "/browse", match: ["/browse"], icon: LibraryBig },
    { label: "Read", href: "/read/genesis/1", match: ["/read"], icon: BookOpen },
    { label: "Projects", href: "/projects", match: ["/projects"], icon: FolderOpen },
    { label: "Account", href: signedIn ? "/account" : "/login", match: ["/account", "/settings", "/login", "/register"], icon: UserRound },
  ];
  return (
    <nav aria-label="Mobile navigation" className="dx-mobile-navigation pointer-events-none fixed inset-x-0 bottom-0 z-20 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden">
      <ul className="pointer-events-auto mx-auto grid w-full max-w-md grid-cols-5 rounded-[1.75rem] border border-border-strong bg-surface p-1 shadow-lg supports-backdrop-filter:bg-surface/95 supports-backdrop-filter:backdrop-blur-lg [@media(prefers-reduced-transparency:reduce)]:bg-surface [@media(prefers-reduced-transparency:reduce)]:backdrop-blur-none">
        {routes.map(({ label, href, match, icon: Icon }) => {
          const current = match.some(root => pathname === root || (root !== "/" && pathname.startsWith(root + "/")));
          return (
            <li key={label} className="min-w-0">
              <Link href={href} aria-current={current ? "page" : undefined}
                className={`flex min-h-12 min-w-11 flex-col items-center justify-center gap-0.5 rounded-3xl px-0.5 text-center text-[11px] leading-tight focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring ${current ? "bg-surface-elevated font-semibold text-fg-primary" : "font-medium text-fg-secondary hover:bg-surface-elevated"}`}>
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={current ? 2.4 : 1.65} />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
