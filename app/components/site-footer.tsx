import { BookOpenText, FileText, Scale, Shield, Tag } from "lucide-react";
import Link from "next/link";

const links = [
  { href: "/pricing", label: "Pricing", icon: Tag },
  { href: "/legal/terms", label: "Terms of Service", icon: Scale },
  { href: "/legal/privacy", label: "Privacy Policy", icon: Shield },
  { href: "/legal/acceptable-use", label: "Acceptable Use", icon: FileText },
  { href: "/legal/attributions", label: "Attributions", icon: BookOpenText },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border-subtle bg-rail">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <p className="text-sm text-fg-secondary">© 2026 DrashX</p>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-2 text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring md:px-3"
            >
              <link.icon aria-hidden="true" className="size-4 shrink-0" strokeWidth={1.5} />
              <span className="min-w-0 wrap-anywhere">{link.label}</span>
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
