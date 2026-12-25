"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { accountControlClass } from "@/app/components/account-fields";
import { editorToolClass } from "@/app/components/editor-chrome";
import { semanticIcons } from "@/app/components/semantic-icons";
import type { ArticleReference } from "@/lib/article-reference";
import type { findCommentaryArticles } from "./article-reference-actions";

type Search = (query: string) => ReturnType<typeof findCommentaryArticles>;

export function ArticleReferencePicker({ search, insert, prepare }: {
  search: Search; insert: (option: ArticleReference) => void; prepare: () => void;
}) {
  const [host, setOpen] = useState<HTMLElement | null>(null), open = Boolean(host);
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
    setOpen(null);
    insert(option);
  }
  function close() {
    setOpen(null);
    trigger.current?.focus();
  }
  return <>
    <button ref={trigger} type="button" aria-label="Reference article" title="Reference article" aria-expanded={open} aria-controls={id}
      className={editorToolClass}
      onClick={() => {
        if (open) close();
        else { prepare(); setResult(undefined); setQuery(""); setCursor(0); setOpen(trigger.current?.closest<HTMLElement>("[data-editor-toolbar]") ?? null); }
      }}><semanticIcons.referenceArticle aria-hidden="true" className="size-5" /></button>
    {host && createPortal(<div id={id} className="absolute inset-x-1 top-full z-20 mt-1 grid max-w-sm gap-1 rounded-2xl border border-border-subtle bg-md-dialog p-2 shadow-lg"
      onBlur={event => {
        if (event.relatedTarget instanceof Node && !event.currentTarget.contains(event.relatedTarget) && event.relatedTarget !== trigger.current) setOpen(null);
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
      <input ref={input} aria-label="Find an article in this project" placeholder="Find an article" role="combobox" aria-autocomplete="list" aria-expanded="true"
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
    </div>, host)}
  </>;
}
