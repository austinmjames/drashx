"use client";

import { useEffect, useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { initialResearchPanels, reduceResearchPanels, type PanelId, type PanelPlace, type ResearchPanelState } from "@/lib/research-panels";
import type { ReaderChapter } from "@/lib/reader-types";

type BookChoice = { slug: string; title: string; chapters: number[] };

function Panel({ id, place, books, chapter, loading, missing, onNavigate }: {
  id: PanelId;
  place: PanelPlace;
  books: BookChoice[];
  chapter: ReaderChapter | null;
  loading: boolean;
  missing: boolean;
  onNavigate: (place: PanelPlace) => void;
}) {
  const book = books.find((item) => item.slug === place.book);
  return <section aria-labelledby={`${id}-panel`} className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3">
    <h2 id={`${id}-panel`} className="text-sm font-semibold">{id === "left" ? "First panel" : "Second panel"}</h2>
    <div className="grid min-w-0 gap-2 sm:grid-cols-2">
      <label className="grid min-w-0 gap-1 text-sm font-medium">Book
        <select className={accountControlClass} value={place.book} onChange={(event) => onNavigate({ book: event.target.value, chapter: 1, verse: null })}>
          {books.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Chapter
        <select className={accountControlClass} value={place.chapter} onChange={(event) => onNavigate({ ...place, chapter: Number(event.target.value), verse: null })}>
          {(book?.chapters ?? [place.chapter]).map((number) => <option key={number} value={number}>{number}</option>)}
        </select>
      </label>
    </div>
    {loading ? <div aria-busy="true"><Skeleton className="h-40 w-full" /></div>
      : missing ? <p role="status" className="text-sm text-fg-secondary">This chapter is not available in {book?.title ?? "this book"}.</p>
      : <ol className="grid max-h-[70vh] gap-3 overflow-auto">
        {chapter?.verses.map((verse) => <li key={verse.osisId}>
          <button type="button" id={`${id}-verse-${verse.number}`} aria-current={place.verse === verse.number ? "true" : undefined}
            onClick={() => onNavigate({ ...place, verse: verse.number })}
            className="grid w-full min-w-0 gap-1 rounded-xl px-2 py-2 text-start hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-[current=true]:bg-md-secondary-container">
            <span className="text-xs font-medium text-fg-secondary">{verse.number}</span>
            <span lang={chapter.direction === "rtl" ? "he" : chapter.languageCode === "grc" ? "grc" : undefined} dir={chapter.direction}
              className={`wrap-anywhere ${chapter.languageCode === "he" ? "scripture-he" : "scripture-grc"}`}>{verse.original}</span>
            <span className="scripture-en wrap-anywhere">{verse.translation}</span>
          </button>
        </li>)}
      </ol>}
  </section>;
}

export function ResearchPanels({ books }: { books: BookChoice[] }) {
  const [state, setState] = useState<ResearchPanelState>(initialResearchPanels);
  const sequence = useRef(0);
  const [loaded, setLoaded] = useState<Record<PanelId, { key: string; chapter: ReaderChapter | null } | null>>({ left: null, right: null });

  function send(event: Parameters<typeof reduceResearchPanels>[1]) {
    sequence.current = event.sequence;
    setState((current) => reduceResearchPanels(current, event));
  }

  useEffect(() => {
    const abort = new AbortController();
    for (const id of ["left", "right"] as const) {
      const place = state[id];
      const key = `${place.book}:${place.chapter}`;
      fetch(`/api/read/${encodeURIComponent(place.book)}/${place.chapter}`, { signal: abort.signal })
        .then(async (response) => {
          if (!response.ok) throw new Error("missing");
          const chapter = await response.json() as ReaderChapter;
          if (!abort.signal.aborted) setLoaded((current) => ({ ...current, [id]: { key, chapter } }));
        })
        .catch(() => {
          if (!abort.signal.aborted) setLoaded((current) => ({ ...current, [id]: { key, chapter: null } }));
        });
    }
    return () => abort.abort();
  }, [state]);

  useEffect(() => {
    for (const id of ["left", "right"] as const) {
      const verse = state[id].verse;
      if (verse) document.getElementById(`${id}-verse-${verse}`)?.scrollIntoView({ block: "nearest" });
    }
  }, [state, loaded]);

  return <div className="grid min-w-0 gap-4">
    <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
      <input type="checkbox" checked={state.linked} onChange={(event) => send({ type: "link", linked: event.target.checked, sequence: sequence.current + 1 })} />
      Link chapter and verse
    </label>
    <div className="grid min-w-0 gap-4 lg:grid-cols-2">
      {(["left", "right"] as const).map((id) => {
        const key = `${state[id].book}:${state[id].chapter}`;
        const ready = loaded[id]?.key === key;
        return <Panel key={id} id={id} place={state[id]} books={books}
          chapter={ready ? loaded[id]?.chapter ?? null : null} loading={!ready} missing={ready && !loaded[id]?.chapter}
          onNavigate={(place) => send({ type: "navigate", panel: id, place, sequence: sequence.current + 1 })} />;
      })}
    </div>
  </div>;
}
