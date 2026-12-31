import { BookOpen, NotebookPen, SquarePen, FileText, Languages, Layers, Mail, Scale, ScrollText, Shield, Tag } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { AnalyticsPreferences } from "./analytics-preferences";
import { PUBLIC_SUPPORT_MAILTO } from "@/lib/public-support";
import { siteSocials } from "@/lib/site-socials";

// Official mark geometry: https://about.x.com/en/who-we-are/brand-toolkit and https://discord.com/branding.
const socialMarks = {
  x: { viewBox: "0 0 1200 1227", path: "M714.163 519.284L1160.89 0H1055.03L667.137 450.887L357.328 0H0L468.492 681.821L0 1226.37H105.866L515.491 750.218L842.672 1226.37H1200L714.137 519.284H714.163ZM569.165 687.828L521.697 619.934L144.011 79.6944H306.615L611.412 515.685L658.88 583.579L1055.08 1150.3H892.476L569.165 687.854V687.828Z" },
  discord: { viewBox: "0 0 126.644 96", path: "M81.15,0c-1.2376,2.1973-2.3489,4.4704-3.3591,6.794-9.5975-1.4396-19.3718-1.4396-28.9945,0-.985-2.3236-2.1216-4.5967-3.3591-6.794-9.0166,1.5407-17.8059,4.2431-26.1405,8.0568C2.779,32.5304-1.6914,56.3725.5312,79.8863c9.6732,7.1476,20.5083,12.603,32.0505,16.0884,2.6014-3.4854,4.8998-7.1981,6.8698-11.0623-3.738-1.3891-7.3497-3.1318-10.8098-5.1523.9092-.6567,1.7932-1.3386,2.6519-1.9953,20.281,9.547,43.7696,9.547,64.0758,0,.8587.7072,1.7427,1.3891,2.6519,1.9953-3.4601,2.0457-7.0718,3.7632-10.835,5.1776,1.97,3.8642,4.2683,7.5769,6.8698,11.0623,11.5419-3.4854,22.3769-8.9156,32.0509-16.0631,2.626-27.2771-4.496-50.9172-18.817-71.8548C98.9811,4.2684,90.1918,1.5659,81.1752.0505l-.0252-.0505ZM42.2802,65.4144c-6.2383,0-11.4159-5.6575-11.4159-12.6535s4.9755-12.6788,11.3907-12.6788,11.5169,5.708,11.4159,12.6788c-.101,6.9708-5.026,12.6535-11.3907,12.6535ZM84.3576,65.4144c-6.2637,0-11.3907-5.6575-11.3907-12.6535s4.9755-12.6788,11.3907-12.6788,11.4917,5.708,11.3906,12.6788c-.101,6.9708-5.026,12.6535-11.3906,12.6535Z" },
} as const;

export const footerLinkClass = "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-2 text-sm underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring md:px-3";

const links = [
  { href: PUBLIC_SUPPORT_MAILTO, label: "Email support", icon: Mail },
  { href: "/features", label: "Features", icon: Layers },
  { href: "/for/authors", label: "For authors", icon: SquarePen },
  { href: "/for/translators", label: "For translators", icon: Languages },
  { href: "/for/readers", label: "For readers", icon: BookOpen },
  { href: "/guides", label: "Writing guides", icon: NotebookPen },
  { href: "/pricing", label: "Pricing", icon: Tag },
  { href: "/changelog", label: "Changelog", icon: ScrollText },
  { href: "/legal/terms", label: "Terms of Service", icon: Scale },
  { href: "/legal/privacy", label: "Privacy Policy", icon: Shield },
  { href: "/legal/acceptable-use", label: "Acceptable Use", icon: FileText },
  { href: "/legal/attributions", label: "Attributions", icon: BookOpen },
] as const;

/** `extra` holds links that exist only while their page does. */
export function SiteFooter({ metrics = false, metricsVerified = false, extra }: { metrics?: boolean; metricsVerified?: boolean; extra?: ReactNode } = {}) {
  return (
    <footer className="mt-auto bg-md-surface-container">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-6">
        <div className="flex min-w-0 flex-wrap items-center gap-2">
          <p className="shrink-0 whitespace-nowrap text-sm text-fg-secondary">© 2026 DrashX</p>
          <nav aria-label="Community links" className="flex min-w-0 flex-wrap gap-1">
            {siteSocials.map(({ id, label, href }) => {
              const mark = socialMarks[id];
              return <a key={id} href={href} aria-label={label} title={label}
                className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-primary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
                <svg aria-hidden="true" focusable="false" viewBox={mark.viewBox} fill="currentColor" className={id === "x" ? "size-5" : "size-6"}>
                  <path d={mark.path} />
                </svg>
              </a>;
            })}
          </nav>
        </div>
        <nav aria-label="Footer" className="grid grid-cols-2 gap-1 sm:flex sm:flex-wrap">
          {metrics && <AnalyticsPreferences verified={metricsVerified} />}
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              prefetch={false}
              className={footerLinkClass}
            >
              <link.icon aria-hidden="true" className="size-4 shrink-0" />
              <span className="min-w-0 wrap-anywhere">{link.label}</span>
            </Link>
          ))}
          {extra}
        </nav>
      </div>
    </footer>
  );
}
