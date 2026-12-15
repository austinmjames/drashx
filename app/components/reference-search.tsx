"use client";

import { Search } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useId, useRef, useState } from "react";
import { useOverlayScroll } from "@/app/components/use-overlay-scroll";
import { projectPassageHref } from "@/lib/project-passage";
import { referenceHref, referenceLabel, searchReferences, type ParsedReference } from "@/lib/references";

export function ReferenceSearch() {
  const router = useRouter();
  const pathname = usePathname() ?? "";
  const activeProject = /^\/projects\/([^/]+)\/commentary\//.exec(pathname)?.[1];
  const listId = useId();
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const hits = query.trim() ? searchReferences(query) : [];
  useOverlayScroll(listRef, open && hits.length > 0);

  function go(hit: ParsedReference) {
    setQuery(referenceLabel(hit));
    setOpen(false);
    router.push(activeProject
      ? projectPassageHref(activeProject, hit.slug, hit.chapter ?? 1, hit.verseStart ?? undefined)
      : referenceHref(hit));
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
      <Search aria-hidden="true" className="pointer-events-none absolute start-3.5 top-3.5 size-5 text-fg-secondary" />
      <input
        id={`${listId}-input`}
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={event => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
          }
        }}
        placeholder="Gen 1:1, Bereishis, Mt 5"
        autoCapitalize="off"
        autoCorrect="off"
        spellCheck={false}
        aria-autocomplete="list"
        aria-controls={listId}
        className="min-h-11 w-full rounded-full border border-border-control bg-surface px-3 py-2 text-sm text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring"
      />
      {open && hits.length > 0 ? (
        <ul
          id={listId}
          role="listbox"
          ref={listRef}
          className="dx-scroll absolute z-50 mt-1 max-h-72 w-full overflow-auto rounded-2xl bg-md-dialog p-1 shadow-lg ring-1 ring-border-subtle"
        >
          {hits.map((hit) => (
              <li
                key={`${hit.osis}-${hit.chapter ?? "book"}-${hit.verseStart ?? ""}`}
                className="flex flex-col gap-1 px-3 py-1 sm:flex-row sm:flex-wrap sm:items-center"
              >
                <button
                  type="button"
                  role="option"
                  aria-selected={false}
                  className="min-h-11 min-w-0 flex-1 py-2 text-left text-sm rounded-xl px-2 hover:bg-surface-elevated"
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => go(hit)}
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
