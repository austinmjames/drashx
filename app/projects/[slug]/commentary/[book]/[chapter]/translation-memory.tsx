"use client";

import { useEffect, useState } from "react";
import { actionButtonClass } from "@/app/components/action-button";
import { readingLanguage, textDirection } from "@/lib/project-tools";
import type { MemoryMatch } from "@/lib/translation-memory";

/** Earlier wording from this project for verses that read almost the same. Shows nothing until there is some. */
export function TranslationMemory({ project, verse, disabled, onUse }: { project: string; verse: number; disabled: boolean; onUse: (match: MemoryMatch) => void }) {
  const [matches, setMatches] = useState<MemoryMatch[]>([]);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`/projects/${encodeURIComponent(project)}/translation-memory/${verse}`, { signal: abort.signal, cache: "no-store" })
      .then(async response => {
        if (!response.ok) throw new Error();
        const { matches: found } = await response.json() as { matches: MemoryMatch[] };
        if (!abort.signal.aborted) { setMatches(found); setFailed(false); }
      }).catch(() => { if (!abort.signal.aborted) setFailed(true); });
    return () => abort.abort();
  }, [project, verse, attempt]);

  if (failed) return <p role="status" className="flex flex-wrap items-center gap-1 text-sm text-fg-secondary">Earlier wording could not be loaded.
    <button type="button" className={actionButtonClass("quiet")} onClick={() => setAttempt(value => value + 1)}>Try again</button></p>;
  if (!matches.length) return null;
  return <section aria-labelledby={`memory-${verse}`} className="grid min-w-0 gap-1">
    <h3 id={`memory-${verse}`} className="text-sm font-medium">Similar verses</h3>
    <ul className="grid min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-3">
      {matches.map(match => { const lang = readingLanguage(match.language); return <li key={match.id} className="grid min-w-0 gap-1 py-2">
        <div className="flex min-w-0 items-center justify-between gap-2">
          <p className="min-w-0 text-xs text-fg-secondary wrap-anywhere"><span className="font-medium text-fg-primary">{match.reference}</span> · {match.differs ? `${match.differs} ${match.differs === 1 ? "word differs" : "words differ"}` : "Same original"}{match.words.length > 0 && <>: <bdi lang={lang} dir={textDirection(lang)} className={`${lang === "grc" ? "scripture-grc" : "scripture-he"} inline-block text-fg-primary`}>{match.words.join(" … ")}</bdi></>}</p>
          <button type="button" disabled={disabled} aria-label={`Use wording from ${match.reference}`} className={actionButtonClass("quiet")} onClick={() => onUse(match)}>Use</button>
        </div>
        <p className="scripture-en whitespace-pre-wrap text-sm wrap-anywhere">{match.body}</p>
      </li>; })}
    </ul>
  </section>;
}
