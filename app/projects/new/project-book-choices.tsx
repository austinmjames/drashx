"use client";

import { ArrowLeft, BookOpen, ChevronRight, FolderPlus, LibraryBig, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { CatalogBook } from "../book-picker";

type Choice = { key: string; title: string; books: number[] };
const control = `${accountSecondaryButtonClass} w-fit max-w-full whitespace-normal text-left`;

export function ProjectBookChoices({ books }: { books: CatalogBook[] }) {
  const [choices, setChoices] = useState<Choice[]>([]);
  const [picking, setPicking] = useState(true);
  const [workId, setWorkId] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const minimumHint = useId();
  const focusNext = useRef(false);
  const addAnother = useRef<HTMLButtonElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!focusNext.current) return;
    focusNext.current = false;
    if (picking) heading.current?.focus();
    else addAnother.current?.focus();
  }, [picking, workId]);

  const groups = new Map<number, { title: string; books: CatalogBook[] }>();
  for (const book of books) {
    if (!groups.has(book.workId)) groups.set(book.workId, { title: book.workTitle, books: [] });
    groups.get(book.workId)!.books.push(book);
  }
  const selectedIds = new Set(choices.flatMap(choice => choice.books));
  const work = workId === null ? undefined : groups.get(workId);

  function add(choice: Choice) {
    if (choice.books.every(id => selectedIds.has(id))) return;
    setChoices(previous => [...previous, choice]);
    setAnnouncement(`Added ${choice.title}.`);
    focusNext.current = true;
    setPicking(false);
    setWorkId(null);
  }

  function browse(id: number | null) {
    focusNext.current = true;
    setWorkId(id);
    setPicking(true);
  }

  return (
    <>
    <fieldset className="min-w-0 rounded-2xl border border-border-strong bg-surface-elevated p-3 sm:p-4">
      <legend className="px-1 text-sm font-semibold">Project books</legend>
      <div className="grid gap-3">
        <p id={minimumHint} className="text-sm text-fg-secondary-elevated">
          {selectedIds.size ? `${selectedIds.size} ${selectedIds.size === 1 ? "book" : "books"} selected` : "Add at least one book or an entire category to create your project."}
        </p>
        <span role="status" className="sr-only">{announcement}</span>
        {Array.from(selectedIds, id => <input type="hidden" key={id} name="bookId" value={id} />)}
        {choices.length > 0 && <ul aria-label="Added categories and books" className="grid gap-1">
          {choices.map(choice => <li key={choice.key} className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-border-strong bg-surface ps-3 text-sm">
            <span className="wrap-anywhere">{choice.title}{choice.key.startsWith("work:") && ` · ${choice.books.length} books`}</span>
            <button type="button" aria-label={`Remove ${choice.title}`} className={`${control} my-1 me-1 min-w-11 px-0`}
              onClick={() => { setChoices(items => items.filter(item => item.key !== choice.key)); setAnnouncement(`Removed ${choice.title}.`); }}>
              <X aria-hidden="true" className="size-4" />
            </button>
          </li>)}
        </ul>}
        {!picking ? (
          <button type="button" ref={addAnother} className={control} onClick={() => browse(null)}><Plus aria-hidden="true" className="size-4" /> Add another</button>
        ) : (
          <div className="grid gap-2">
            {work && <button type="button" className={control} onClick={() => browse(null)}>
              <ArrowLeft aria-hidden="true" className="size-4" /> All categories
            </button>}
            <h2 ref={heading} tabIndex={-1} className="font-display text-lg font-semibold">{work?.title ?? "Choose a category"}</h2>
            <ul className="grid gap-2">
              {work ? work.books.map(book => (
                <li key={book.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-2">
                  <span className="inline-flex min-w-0 items-center gap-2 text-sm"><BookOpen aria-hidden="true" className="size-4 shrink-0" /><span className="wrap-anywhere">{book.title}</span></span>
                  <button type="button" className={control} disabled={selectedIds.has(book.id)} aria-label={`Add ${book.title}`}
                    onClick={() => add({ key: `book:${book.id}`, title: book.title, books: [book.id] })}>
                    {selectedIds.has(book.id) ? "Added" : <><Plus aria-hidden="true" className="size-4" /> Add</>}
                  </button>
                </li>
              )) : [...groups].map(([id, group]) => (
                <li key={id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-2">
                  <button type="button" className={control} aria-label={`Browse ${group.title} books`} onClick={() => browse(id)}>
                    <LibraryBig aria-hidden="true" className="size-4 shrink-0" /> {group.title}<ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                  </button>
                  <button type="button" className={control} disabled={group.books.every(book => selectedIds.has(book.id))}
                    aria-label={`Add all ${group.title} books`}
                    onClick={() => add({ key: `work:${id}`, title: group.title, books: group.books.map(book => book.id) })}>
                    {group.books.every(book => selectedIds.has(book.id)) ? "Added" : <><Plus aria-hidden="true" className="size-4" /> Add all</>}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </fieldset>
    <button type="submit" disabled={!selectedIds.size} aria-describedby={minimumHint}
      className={`${accountButtonClass} w-full disabled:opacity-50 sm:w-fit`}>
      <FolderPlus aria-hidden="true" className="size-4" /> Create project
    </button>
    </>
  );
}
