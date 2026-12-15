"use client";

import { StatusNotice } from "@/app/components/status-notice";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { addBookToLibrary } from "@/app/actions/library";
import { libraryBookSlugs } from "@/lib/library";
import {
  referenceHref,
  referenceLabel,
  searchReferences,
  type ParsedReference,
} from "@/lib/references";
import { safeNextPath } from "@/lib/slug";

const visitorSlugs = libraryBookSlugs(null, []);

export function ReferenceSearch({
  librarySlugs = visitorSlugs,
  signedIn = false,
}: {
  librarySlugs?: readonly string[];
  signedIn?: boolean;
}) {
  const router = useRouter();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const hits = query.trim() ? searchReferences(query) : [];
  const inLibrary = new Set(librarySlugs);
  useOverlayScroll(listRef, open && hits.length > 0);

  function go(hit: ParsedReference) {
    setQuery(referenceLabel(hit));
    setOpen(false);
    router.push(referenceHref(hit));
  }

  async function add(hit: ParsedReference) {
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(safeNextPath(referenceHref(hit)))}`);
      return;
    }
    const result = await addBookToLibrary(hit.slug);
    if (!result.ok) {
      setNote(result.error);
      return;
    }
    setNote(null);
    router.refresh();
  }

  return (
    <form
      role="search"
      className="relative w-full min-w-0"
      onSubmit={(event) => {
        event.preventDefault();
        if (hits[0]) go(hits[0]);
      }}
    >
      <label className="sr-only" htmlFor={`${listId}-input`}>
        Jump to a passage
      </label>
      <input
        id={`${listId}-input`}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setNote(null);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        placeholder="Gen 1:1, Bereishis, Mt 5"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-controls={listId}
        className="min-h-11 w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
      />
      {note ? (
        <div className="absolute z-50 mt-1 w-full">
          <StatusNotice tone="error">{note}</StatusNotice>
        </div>
      ) : null}
      {open && hits.length > 0 && !note ? (
        <ul
          id={listId}
          role="listbox"
          ref={listRef}
          className="dx-scroll absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-950"
        >
          {hits.map((hit) => {
            const saved = inLibrary.has(hit.slug);
            return (
              <li
                key={`${hit.osis}-${hit.chapter ?? "book"}-${hit.verseStart ?? ""}`}
                className="flex flex-col gap-1 px-3 py-1 sm:flex-row sm:flex-wrap sm:items-center"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="min-h-11 min-w-0 flex-1 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-900"
                  onMouseDown={(event) => {
                    event.preventDefault();
                    go(hit);
                  }}
                >
                  {referenceLabel(hit)}
                </button>
                {saved ? null : (
                  <>
                    <span className="text-[13px] text-fg-secondary">Not in your library</span>
                    <button
                      type="button"
                      className="inline-flex min-h-11 items-center rounded-full border border-border-control px-3 text-sm font-medium text-fg-primary"
                      onMouseDown={(event) => {
                        event.preventDefault();
                        void add(hit);
                      }}
                    >
                      Add to library
                    </button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      ) : null}
    </form>
  );
}
