import { AtSign, BookOpenText, FileText, MessageCircle, Scale, ScrollText, Shield, Tag } from "lucide-react";
import Link from "next/link";
import { siteSocials } from "@/lib/site-socials";

const links = [
  { href: "/pricing", label: "Pricing", icon: Tag },
  { href: "/changelog", label: "Changelog", icon: ScrollText },
  { href: "/legal/terms", label: "Terms of Service", icon: Scale },
  { href: "/legal/privacy", label: "Privacy Policy", icon: Shield },
  { href: "/legal/acceptable-use", label: "Acceptable Use", icon: FileText },
  { href: "/legal/attributions", label: "Attributions", icon: BookOpenText },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto bg-md-surface-container">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex items-center gap-2">
          <p className="text-sm text-fg-secondary">© 2026 DrashX</p>
          <nav aria-label="Community links" className="flex gap-1">
            {siteSocials.map(({ id, label, href }) => {
              const Icon = id === "x" ? AtSign : MessageCircle;
              return <a key={id} href={href} aria-label={label} title={label}
                className="inline-flex size-11 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high hover:text-fg-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                <Icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
              </a>;
            })}
          </nav>
        </div>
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
