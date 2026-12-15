"use client";

import { BookOpen, FolderOpen, House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export function MobileNavigation({ signedIn }: { signedIn: boolean }) {
  const pathname = usePathname() ?? "";
  const routes = [
    { label: "Home", href: "/", match: ["/"], icon: House },
    { label: "Read", href: "/read/genesis/1", match: ["/read", "/browse"], icon: BookOpen },
    { label: "Projects", href: "/projects", match: ["/projects"], icon: FolderOpen },
    { label: "Account", href: signedIn ? "/account" : "/login", match: ["/account", "/profile", "/settings", "/login", "/register"], icon: UserRound },
  ];
  return (
    <nav aria-label="Mobile navigation" className="dx-mobile-navigation fixed inset-x-0 bottom-0 z-20 bg-md-surface-container pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_var(--border-subtle)] md:hidden">
      <ul className="mx-auto grid w-full max-w-lg grid-cols-4 px-1 py-1">
        {routes.map(({ label, href, match, icon: Icon }) => {
          const current = match.some(root => pathname === root || (root !== "/" && pathname.startsWith(root + "/")));
          return (
            <li key={label} className="min-w-0">
              <Link href={href} aria-current={current ? "page" : undefined}
                className={`group flex min-h-16 min-w-11 flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs leading-tight focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring ${current ? "font-semibold text-fg-primary" : "font-medium text-fg-secondary"}`}>
                <span className={`inline-flex h-8 w-14 items-center justify-center rounded-full ${current ? "bg-md-secondary-container text-md-on-secondary-container" : "group-hover:bg-md-surface-high"}`}>
                  <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={current ? 2.2 : 1.65} />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
