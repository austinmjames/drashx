"use client";

import { useEffect, useId, useRef, useState } from "react";
import { accountControlClass } from "@/app/components/account-fields";
import { referenceIconButton, ReferenceToolContents } from "./reference-toolbar-icons";
import type { ArticleReference } from "@/lib/article-reference";
import type { findCommentaryArticles } from "./article-reference-actions";

type Search = (query: string) => ReturnType<typeof findCommentaryArticles>;

export function ArticleReferencePicker({ search, insert, prepare }: {
  search: Search; insert: (option: ArticleReference) => void; prepare: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [cursor, setCursor] = useState(0);
  const [result, setResult] = useState<Awaited<ReturnType<Search>> & { query: string }>();
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const matches = result?.query === query ? result.items : [];
  const selected = matches[cursor];
  useEffect(() => {
    if (!open) return;
    input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    let ignore = false;
    const wait = setTimeout(async () => {
      try {
        const data = await search(query);
        if (!ignore) setResult({ ...data, query });
      } catch {
        if (!ignore) setResult({ items: [], query, unavailable: true });
      }
    }, query ? 200 : 0);
    return () => { ignore = true; clearTimeout(wait); };
  }, [open, query, search]);

  function choose(option: ArticleReference) {
    setOpen(false);
    insert(option);
  }
  function close() {
    setOpen(false);
    trigger.current?.focus();
  }
  return <div className="relative min-w-0">
    <button ref={trigger} type="button" aria-label="Reference article" aria-expanded={open} aria-controls={id}
      className={referenceIconButton}
      onClick={() => {
        if (open) close();
        else { prepare(); setResult(undefined); setQuery(""); setCursor(0); setOpen(true); }
      }}><ReferenceToolContents kind="article" label="Reference article" tooltip={!open} /></button>
    {open && <div id={id} className="z-10 grid w-full max-w-sm gap-1 rounded-2xl bg-md-dialog p-2 ring-1 ring-border-subtle sm:min-w-64"
      onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.parentElement?.contains(event.relatedTarget)) setOpen(false);
      }}
      onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
        if (event.key === "Enter" && event.target === input.current) {
          event.preventDefault();
          if (selected) choose(selected);
        }
        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
          event.preventDefault();
          if (matches.length) setCursor(index => (index + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
        }
      }}>
      <label htmlFor={id + "-input"} className="text-xs font-medium">Find an article in this project</label>
      <input ref={input} id={id + "-input"} role="combobox" aria-autocomplete="list" aria-expanded="true"
        aria-controls={id + "-list"} aria-activedescendant={selected ? id + "-" + selected.articleId : undefined}
        className={accountControlClass} type="search" maxLength={80} value={query}
        onChange={event => { setQuery(event.target.value); setCursor(0); }} />
      <div id={id + "-list"} role="listbox" aria-label="Matching articles">
        {matches.map((option, index) => <div key={option.articleId} id={id + "-" + option.articleId}
          role="option" tabIndex={-1} aria-selected={index === cursor}
          className={`flex min-h-11 cursor-pointer flex-col justify-center rounded-xl px-3 py-1 text-sm ${index === cursor ? "bg-md-secondary-container" : "hover:bg-md-surface-high"}`}
          onPointerDown={event => event.preventDefault()} onClick={() => choose(option)}>
          <span className="wrap-anywhere">{option.label}</span>
          <span className="text-xs capitalize text-fg-secondary">{option.scope}</span>
        </div>)}
      </div>
      {!matches.length && <p role="status" className="px-2 py-1 text-sm text-fg-secondary">
        {result?.query !== query ? "Looking up articles…" : result.unavailable ? "Articles couldn’t be loaded." : "No matching articles."}
      </p>}
    </div>}
  </div>;
}
