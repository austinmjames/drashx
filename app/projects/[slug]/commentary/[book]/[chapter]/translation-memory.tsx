"use client";

import { useEffect, useState } from "react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { TranslationMemoryMatch } from "@/lib/translation-memory";

/** Suggests earlier edited translations of the same source. Applying one only fills the open draft. */
export function TranslationMemory({ project, verse, onApply }: {
  project: string;
  verse: number;
  onApply: (translation: string) => void;
}) {
  const [matches, setMatches] = useState<TranslationMemoryMatch[] | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/api/projects/${encodeURIComponent(project)}/translation-memory?verse=${verse}`, { signal: abort.signal, cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("unavailable");
        const body = await response.json() as { matches?: TranslationMemoryMatch[] };
        if (!abort.signal.aborted) setMatches(Array.isArray(body.matches) ? body.matches : []);
      })
      .catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [project, verse]);

  if (failed) return <p role="status" className="text-sm text-fg-secondary">Translation memory could not be loaded.</p>;
  if (!matches) return <p role="status" className="text-sm text-fg-secondary">Looking for earlier translations of this source…</p>;
  if (!matches.length) return null;
  return <section aria-label="Translation memory" className="grid min-w-0 gap-2 rounded-xl bg-md-surface-container p-3">
    <h3 className="text-sm font-medium">Earlier translations of this source</h3>
    <ul className="grid gap-2">
      {matches.map((match) => <li key={match.verseId} className="grid min-w-0 gap-1">
        <p className="text-xs text-fg-secondary">{match.osisId}</p>
        <p className="whitespace-pre-wrap text-sm leading-relaxed">{match.translation}</p>
        <button type="button" className={`${accountSecondaryButtonClass} w-fit`} onClick={() => onApply(match.translation)}>Use this translation</button>
      </li>)}
    </ul>
  </section>;
}
