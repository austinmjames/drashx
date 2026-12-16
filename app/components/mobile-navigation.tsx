"use client";

import { BookOpen, FolderOpen, House, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useId, useLayoutEffect, useRef, useState } from "react";
import { displayedVerseAddresses, type VerseNumbering } from "@/lib/verse-numbering";
import type { ReaderNaming } from "@/lib/reader-names";
import { ReaderBrowser, type BrowsePosition } from "@/app/components/reader-browser";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { SETTINGS_ACCOUNT_HREF } from "@/lib/settings-account";
import { browserStart, numberedChapterDestination, numberedChapterIndex, readerLocation, type ChapterIndex } from "@/lib/reader-navigation";

export function MobileNavigation({ signedIn, chapters, numberingByProject, naming }: {
  signedIn: boolean;
  naming?: ReaderNaming;
  chapters: ChapterIndex;
  numberingByProject: Record<string, VerseNumbering>;
}) {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const route = readerLocation(pathname);
  const project = route?.project ?? Object.keys(numberingByProject).find(slug => {
    const path = `/projects/${encodeURIComponent(slug)}`;
    return pathname === path || pathname.startsWith(path + "/");
  });
  const numbering = project ? numberingByProject[project] ?? "hebrew" : "hebrew";
  const id = useId();
  const sheet = useRef<HTMLDialogElement>(null);
  const read = useRef<HTMLButtonElement>(null);
  const [browser, setBrowser] = useState<{ pathname: string; position: BrowsePosition } | null>(null);
  const open = browser?.pathname === pathname;
  useOverlayScroll(sheet, open);

  useLayoutEffect(() => {
    const dialog = sheet.current;
    if (!dialog) return;
    if (!open) {
      if (dialog.open) dialog.close();
      return;
    }
    if (!dialog.open) dialog.showModal();
    const desktop = window.matchMedia("(min-width: 768px)");
    const closeOnDesktop = () => { if (desktop.matches && dialog.open) dialog.close(); };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [open]);

  function close() {
    sheet.current?.close();
    setBrowser(null);
    requestAnimationFrame(() => {
      if (!sheet.current?.open) read.current?.focus({ preventScroll: true });
    });
  }

  const routes = [
    { label: "Home", href: "/", match: ["/"], icon: House },
    { label: "Read", match: ["/read", "/browse"], icon: BookOpen },
    { label: "Projects", href: "/projects", match: ["/projects"], icon: FolderOpen },
    { label: "Account", href: signedIn ? SETTINGS_ACCOUNT_HREF : "/login", match: ["/account", "/profile", "/settings", "/login", "/register"], icon: UserRound },
  ];
  return (
    <>
      <nav aria-label="Mobile navigation" className="dx-mobile-navigation fixed inset-x-0 bottom-0 z-20 bg-md-surface-container pb-[env(safe-area-inset-bottom)] shadow-[0_-1px_0_var(--border-subtle)] md:hidden">
        <ul className="mx-auto grid w-full max-w-lg grid-cols-4 px-1 py-1">
          {routes.map(({ label, href, match, icon: Icon }) => {
            const current = label === "Read" ? open || !!route || pathname.startsWith("/browse") || pathname.startsWith("/read")
              : (label !== "Projects" || !route) && match.some(root => pathname === root || (root !== "/" && pathname.startsWith(root + "/")));
            const className = `group flex min-h-16 min-w-11 w-full flex-col items-center justify-center gap-1 rounded-xl px-1 text-center text-xs leading-tight focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-focus-ring ${current ? "font-semibold text-fg-primary" : "font-medium text-fg-secondary"}`;
            const icon = (
              <span className={`inline-flex h-8 w-14 items-center justify-center rounded-full ${current ? "bg-md-secondary-container text-md-on-secondary-container" : "group-hover:bg-md-surface-high"}`}>
                <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={current ? 2.2 : 1.65} />
              </span>
            );
            return (
              <li key={label} className="min-w-0">
                {href ? (
                  <Link href={href} aria-current={current ? "page" : undefined} className={className}>{icon}{label}</Link>
                ) : (
                  <button ref={read} type="button" aria-haspopup="dialog" aria-controls={id} aria-expanded={open}
                    aria-current={current ? "location" : undefined} className={className}
                    onClick={() => setBrowser({ pathname, position: { level: browserStart(undefined, naming) } })}>{icon}{label}</button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      <dialog ref={sheet} id={id} aria-labelledby={`${id}-title`}
        onClick={event => { if (event.target === event.currentTarget) close(); }}
        onCancel={event => {
          event.preventDefault();
          close();
        }}
        onClose={() => { if (!sheet.current?.open) setBrowser(null); }}
        className="dx-scroll fixed inset-x-0 top-auto bottom-0 m-0 max-h-[min(82dvh,35rem)] w-full max-w-full overflow-auto overscroll-contain rounded-t-[1.75rem] bg-md-dialog p-0 text-fg-primary shadow-xl backdrop:bg-scrim/45 md:hidden">
        {open && (
          <div className="px-3 pt-2 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <ReaderBrowser naming={naming} chapters={numberedChapterIndex(chapters,numbering)} titleId={`${id}-title`} position={browser.position}
              location={route ? { ...route.book, chapter: displayedVerseAddresses(numbering,route.book.osis,{chapter:route.chapter,verse:1})[0]?.chapter ?? route.chapter } : undefined}
              move={position => setBrowser({ position, pathname })}
              select={(book, chapter) => {
                const target = numberedChapterDestination(project, book, chapter, numbering);
                if (target) { close();router.push(target); }
              }}
              close={close} />
          </div>
        )}
      </dialog>
    </>
  );
}
