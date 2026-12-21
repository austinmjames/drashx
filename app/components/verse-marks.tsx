"use client";

import { Bookmark, Highlighter } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { readVerseMarks, toggleVerseMark, type VerseMarkState } from "@/app/bookmarks/actions";
import { verseMarkLabel, type VerseMarkKind } from "@/lib/personal-marks";

const buttonClass =
  "inline-flex size-11 items-center justify-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring";

export function VerseMarks({ osisId, returnPath }: { osisId: string; returnPath: string }) {
  const [state, setState] = useState<VerseMarkState | null>(null);

  useEffect(() => {
    const article = document.getElementById(osisId);
    article?.classList.toggle("underline", Boolean(state?.highlight));
    article?.classList.toggle("decoration-fg-secondary", Boolean(state?.highlight));
    article?.classList.toggle("underline-offset-4", Boolean(state?.highlight));
  }, [osisId, state?.highlight]);

  useEffect(() => {
    let cancelled = false;
    readVerseMarks([osisId]).then((marks) => {
      if (!cancelled) setState(marks[osisId] ?? { signedIn: false, bookmark: false, highlight: false });
    }).catch(() => {
      if (!cancelled) setState({ signedIn: false, bookmark: false, highlight: false, unavailable: true });
    });
    return () => {
      cancelled = true;
    };
  }, [osisId]);

  async function toggle(kind: VerseMarkKind) {
    const next = await toggleVerseMark(osisId, kind);
    setState(next);
  }

  if (!state) return <span className="inline-flex h-11" aria-hidden="true" />;
  if (!state.signedIn) {
    return (
      <Link href={`/login?next=${encodeURIComponent(returnPath)}`} className={buttonClass} aria-label="Sign in to bookmark or highlight this verse" title="Sign in to bookmark">
        <Bookmark aria-hidden="true" className="size-4" />
      </Link>
    );
  }
  if (state.unavailable) return null;

  return (
    <span className="inline-flex" data-verse-action>
      <button type="button" className={buttonClass} aria-pressed={state.bookmark} aria-label={verseMarkLabel("bookmark", state.bookmark)} title={verseMarkLabel("bookmark", state.bookmark)} onClick={() => toggle("bookmark")}>
        <Bookmark aria-hidden="true" className={`size-4 ${state.bookmark ? "fill-current" : ""}`} />
      </button>
      <button type="button" className={buttonClass} aria-pressed={state.highlight} aria-label={verseMarkLabel("highlight", state.highlight)} title={verseMarkLabel("highlight", state.highlight)} onClick={() => toggle("highlight")}>
        <Highlighter aria-hidden="true" className="size-4" />
      </button>
    </span>
  );
}
