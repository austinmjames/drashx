"use client";

import { ArrowLeft, BookOpen, ChevronRight, FolderPlus, LibraryBig, Plus, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { BookChoiceNode } from "./project-book-taxonomy";

type Choice = BookChoiceNode;

function Name({ node }: { node: Choice }) {
  return <span className="min-w-0 wrap-anywhere">{node.hebrew ? <>
    <span lang="he" dir="rtl" className="font-semibold">{node.hebrew}</span>{" "}
    <span className="text-xs text-fg-secondary">{node.title}</span>
  </> : node.title}</span>;
}
const control = `${accountSecondaryButtonClass} w-fit max-w-full whitespace-normal text-left`;

export function ProjectBookChoices({ roots }: { roots: BookChoiceNode[] }) {
  const [choices, setChoices] = useState<Choice[]>([]);
  const [picking, setPicking] = useState(true);
  const [path, setPath] = useState<Choice[]>([]);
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
  }, [picking, path]);

  const selectedIds = new Set(choices.flatMap(choice => choice.ids));
  const selectedKeys = new Set(choices.map(choice => choice.key));
  const active = path.at(-1);

  function add(choice: Choice) {
    if (selectedKeys.has(choice.key)) return;
    setChoices(previous => [...previous, choice]);
    setAnnouncement(`Added ${choice.title}.`);
    focusNext.current = true;
    setPicking(false);
    setPath([]);
  }

  function browse(next: Choice[]) {
    focusNext.current = true;
    setPath(next);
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
            <span><Name node={choice} />{choice.children.length > 0 && <span className="text-xs text-fg-secondary"> · {choice.ids.length} books</span>}</span>
            <button type="button" aria-label={`Remove ${choice.title}`} className={`${control} my-1 me-1 min-w-11 px-0`}
              onClick={() => { setChoices(items => items.filter(item => item.key !== choice.key)); setAnnouncement(`Removed ${choice.title}.`); }}>
              <X aria-hidden="true" className="size-4" />
            </button>
          </li>)}
        </ul>}
        {!picking ? (
          <button type="button" ref={addAnother} className={control} onClick={() => browse([])}><Plus aria-hidden="true" className="size-4" /> Add another</button>
        ) : (
          <div className="grid gap-2">
            {active && <nav aria-label="Book category path" className="flex flex-wrap items-center gap-2">
              <button type="button" className={control} onClick={() => browse(path.slice(0, -1))}>
                <ArrowLeft aria-hidden="true" className="size-4" /> Back
              </button>
              <button type="button" className={control} onClick={() => browse([])}>All categories</button>
              {path.slice(0, -1).map((ancestor, index) => (
                <button type="button" className={control} key={ancestor.key} onClick={() => browse(path.slice(0, index + 1))}><Name node={ancestor} /></button>
              ))}
            </nav>}
            <h2 ref={heading} tabIndex={-1} className="font-display text-lg font-semibold">{active ? <Name node={active} /> : "Choose a category"}</h2>
            <ul className="grid gap-2">
              {(active?.children ?? roots).map(node => {
                const branch = node.children.length > 0;
                const alreadyAdded = selectedKeys.has(node.key);
                return (
                  <li key={node.key} className="flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-xl bg-surface p-2">
                    {branch ? <button type="button" className={control} onClick={() => browse([...path, node])}>
                      <LibraryBig aria-hidden="true" className="size-4 shrink-0" /> <Name node={node} /><ChevronRight aria-hidden="true" className="size-4 shrink-0" />
                    </button> : <span className="inline-flex min-w-0 items-center gap-2 text-sm">
                      <BookOpen aria-hidden="true" className="size-4 shrink-0" /><Name node={node} />
                    </span>}
                    <button type="button" className={`${control} disabled:opacity-50`} disabled={alreadyAdded}
                      aria-label={`${alreadyAdded ? "Added" : branch ? "Add all" : "Add"} ${node.title}`}
                      onClick={() => add(node)}>
                      {alreadyAdded ? "Added" : <><Plus aria-hidden="true" className="size-4" /> {branch ? "Add all" : "Add"}</>}
                    </button>
                  </li>
                );
              })}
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
