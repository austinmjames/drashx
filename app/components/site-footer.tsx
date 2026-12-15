import Link from "next/link";

const links = [
  { href: "/pricing", label: "Pricing" },
  { href: "/legal/terms", label: "Terms of Service" },
  { href: "/legal/privacy", label: "Privacy Policy" },
  { href: "/legal/acceptable-use", label: "Acceptable Use" },
  { href: "/legal/attributions", label: "Attributions" },
] as const;

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-foreground/15">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <p className="text-sm text-foreground/70">© 2026 DrashX</p>
        <nav aria-label="Footer" className="flex flex-col md:flex-row md:flex-wrap">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="inline-flex min-h-11 items-center text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground md:px-3"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </footer>
  );
}
