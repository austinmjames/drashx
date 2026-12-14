"use client";

import { useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import {
  referenceHref,
  referenceLabel,
  searchReferences,
  type ParsedReference,
} from "@/lib/references";

export function ReferenceSearch() {
  const router = useRouter();
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const hits = query.trim() ? searchReferences(query) : [];
  useOverlayScroll(listRef, open && hits.length > 0);

  function go(hit: ParsedReference) {
    setQuery(referenceLabel(hit));
    setOpen(false);
    router.push(referenceHref(hit));
  }

  return (
    <form
      role="search"
      className="relative min-w-0 flex-1"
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
        className="w-full rounded border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950"
      />
      {open && hits.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          ref={listRef}
          className="dx-scroll absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded border border-zinc-200 bg-white shadow-lg dark:border-zinc-700 dark:bg-zinc-950"
        >
          {hits.map((hit) => (
            <li key={`${hit.osis}-${hit.chapter ?? "book"}-${hit.verseStart ?? ""}`}>
              <button
                type="button"
                className="block w-full px-3 py-2 text-left text-sm hover:bg-zinc-100 dark:hover:bg-zinc-900"
                onMouseDown={(event) => {
                  event.preventDefault();
                  go(hit);
                }}
              >
                {referenceLabel(hit)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </form>
  );
}
