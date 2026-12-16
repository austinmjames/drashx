"use client";

import { useCallback, useId, useSyncExternalStore, type ReactNode } from "react";
import { isTranslationSlug, publicTranslationText, translationPreferenceKey, type PublicTranslationChoice, type PublicTranslationTexts } from "@/lib/public-translation-choice";

const changed = "drashx-public-translation";
const serverSnapshot = () => null;
const memory = new Map<string, string>();
function subscribe(callback: () => void) {
  window.addEventListener(changed, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(changed, callback);
    window.removeEventListener("storage", callback);
  };
}

export function usePublicTranslation(book: string, project?: string) {
  const key = translationPreferenceKey(book, project);
  const value = useSyncExternalStore(subscribe, useCallback(() => {
    try {
      const stored = localStorage.getItem(key);
      return isTranslationSlug(stored) ? stored : null;
    } catch { return memory.get(key) ?? null; }
  }, [key]), serverSnapshot);
  return [value, (slug: string | null) => {
    if (isTranslationSlug(slug)) memory.set(key, slug);
    else memory.delete(key);
    try {
      if (isTranslationSlug(slug)) localStorage.setItem(key, slug);
      else localStorage.removeItem(key);
    } catch { /* Keep the current page preference in memory if storage is blocked. */ }
    window.dispatchEvent(new Event(changed));
  }] as const;
}

export function PublicVerseTranslation({ book, project, alternatives, choices, children }: {
  book: string;
  project?: string;
  alternatives?: PublicTranslationTexts;
  choices?: PublicTranslationChoice[];
  children: ReactNode;
}) {
  const [selected] = usePublicTranslation(book, project);
  const edition = choices?.find(choice => choice.slug === selected);
  const alternate = edition ? publicTranslationText(alternatives, selected) : undefined;
  if (project) return edition ? <div className="grid gap-2">
    {children}
    <div className="grid gap-1 rounded-xl bg-surface-elevated px-3 py-2" data-translation-comparison>
      <p className="text-xs font-medium text-fg-secondary">Compare: {edition.title}</p>
      {alternate
        ? <p lang="en" className="scripture-en whitespace-pre-wrap wrap-anywhere">{alternate}</p>
        : <p className="text-xs text-fg-secondary">This verse isn’t available in this edition.</p>}
    </div>
  </div> : children;
  if (alternate) return <p lang="en" className="scripture-en whitespace-pre-wrap wrap-anywhere">{alternate}</p>;
  return edition ? <div className="grid gap-1">
    {children}
    <p className="text-xs leading-snug text-fg-secondary">Default text shown. Not available in {edition.title}.</p>
  </div> : children;
}

export function PublicTranslationSelector({ book, project, defaultTitle, choices, onChoose }: {
  book: string;
  project?: string;
  defaultTitle: string;
  choices: PublicTranslationChoice[];
  onChoose?: (edition: string | null) => void;
}) {
  const [selected, setSelected] = usePublicTranslation(book, project);
  const id = useId();
  if (!choices.length) return null;
  return (
    <div className="mb-4 grid gap-1.5 text-sm font-medium">
      <label htmlFor={id}>{project ? "Compare translation" : "Translation edition"}</label>
      <select id={id} aria-describedby={`${id}-hint`} className="min-h-11 min-w-0 rounded-xl border border-border-control bg-surface px-3 text-base text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
        value={choices.some(choice => choice.slug === selected) ? selected! : ""}
        onChange={event => {
          const edition = event.target.value || null;
          setSelected(edition);
          onChoose?.(edition);
        }}>
        <option value="">{project ? "No comparison" : `${defaultTitle} (default)`}</option>
        {choices.map(choice => <option key={choice.slug} value={choice.slug}>{choice.title}</option>)}
      </select>
      <p id={`${id}-hint`} className="text-xs font-normal leading-snug text-fg-secondary">{project ? "Only you see the comparison. It doesn’t change the project translation or its saved edits." : "Uncovered verses use the default."}</p>
    </div>
  );
}
