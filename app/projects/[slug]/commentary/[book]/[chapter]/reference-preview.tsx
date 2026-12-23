"use client";

import { useId, useState, type ReactNode } from "react";
import Link from "next/link";
import type { ParsedReference } from "@/lib/references";
import type { ReaderChapter, ReaderVerse } from "@/lib/reader-types";
import { Skeleton } from "@/app/components/skeleton";
import { scriptureHtmlLang } from "@/lib/scripture-display";

export function ReferencePreview({ reference, href, children }: { reference: ParsedReference; href: string; children: ReactNode }) {
  const panelId = useId();
  const [open, setOpen] = useState(false);
  const [hover, setHover] = useState(false);
  const [status, setStatus] = useState<"idle" | "pending" | "loaded" | "failed">("idle");
  const [passage, setPassage] = useState<{ verses: ReaderVerse[]; direction: ReaderChapter["direction"]; languageCode: string } | null>(null);
  async function load() {
    if (status !== "idle") return;
    setStatus("pending");
    try {
      const result = await fetch(`/api/read/${encodeURIComponent(reference.slug)}/${reference.chapter}`);
      if (!result.ok) throw new Error("Reference unavailable");
      const chapter = await result.json() as ReaderChapter;
      const verses = chapter.verses.filter((verse) =>
        verse.number >= (reference.verseStart ?? 1) && verse.number <= (reference.verseEnd ?? reference.verseStart ?? 1));
      setPassage({ verses, direction: chapter.direction, languageCode: chapter.languageCode });
      setStatus(verses.length ? "loaded" : "failed");
    } catch {
      setStatus("failed");
    }
  }
  return <span className="relative" onPointerEnter={(event) => { if (event.pointerType === "mouse") { setHover(true); void load(); } }}
    onPointerLeave={() => setHover(false)} onKeyDown={(event) => { if (event.key === "Escape") { setOpen(false); setHover(false); } }}>
    <button type="button" className="min-h-11 underline underline-offset-2" aria-expanded={open || hover} aria-controls={panelId}
      onClick={() => { setOpen((value) => !value); void load(); }}>{children}</button>
    <span id={panelId} hidden={!open && !hover} className="absolute start-0 top-full z-10 w-64 max-w-[calc(100vw-2rem)] rounded border border-border-subtle bg-canvas p-3 text-sm shadow-md">
      {status === "pending" && <span aria-busy="true" aria-label="Loading passage"><Skeleton className="h-8 w-full" /></span>}
      {status === "failed" && <span>Preview unavailable.</span>}
      {passage && <span className="block max-h-52 overflow-auto">
        {passage.verses.map((verse) => <span key={verse.osisId} className="mb-2 block break-words">
          <span className="font-semibold">{verse.number} </span>
          <span className="block" lang={scriptureHtmlLang(passage.languageCode)} dir={passage.direction}>{verse.original}</span>
          <span className="block">{verse.translation}</span>
        </span>)}
      </span>}
      <Link className="inline-flex min-h-11 items-center underline" href={href}>Open passage in reader</Link>
    </span>
  </span>;
}
