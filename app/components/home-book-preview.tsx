"use client";

import { BookOpen, BookOpenText } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { accountSecondaryButtonClass } from "./account-fields";
import styles from "./home-book-preview.module.css";

const pages = [
  {
    folio: "12", title: "Genesis", subtitle: "Chapter 1",
    columns: [
      [
        ["1:1  The opening", "The reading begins on the largest scale: the heavens and the earth. The first line sets the scope for the whole account before drawing attention to details within it."],
        ["Look at the sequence", "Notice how the chapter moves from broad description to particular places and acts. That shift gives a reader a simple way to follow the passage."],
        ["1:2  A pause in the story", "Before anything changes, the reader is given a picture of the scene. In a printed commentary, a short paragraph here lets that moment stand on its own."],
      ],
      [
        ["1:3  Light", "Speech and action follow one another closely. Marking the two together makes the pattern easy to spot when it returns later in the chapter."],
        ["Reading note", "Compare the order of speech, action, and naming. Repetition is a useful clue to the way these verses are arranged."],
        ["1:4–5  A pattern", "The sequence ends by giving names to what has been separated. This gives the next part of the narrative a rhythm the reader can recognize."],
      ],
    ],
  },
  {
    folio: "13", title: "Genesis", subtitle: "",
    columns: [
      [
        ["1:6–8  Another distinction", "The scene changes, but the familiar rhythm continues. A commentary can keep this connection in view without repeating the whole explanation."],
        ["Compare the phrasing", "Read the short sections in order. Where the words recur, ask what stays the same and what the new scene adds."],
        ["1:9  Land and sea", "A new boundary makes the world of the chapter more concrete. The section moves from the scene as a whole to places that can be named."],
      ],
      [
        ["1:10  Naming", "Names help the reader distinguish the elements introduced in the story. They also mark the conclusion of this small sequence."],
        ["For further study", "Follow the language of separation through the rest of the chapter. Notice when the account uses the same language and when it introduces a new pattern."],
        ["1:11–12  Growth", "The new scene builds on what came before it. A short note anchors the change without interrupting the reader’s sense of the whole chapter."],
      ],
    ],
  },
] as const;

export function HomeBookPreview({ className }: { className: string }) {
  const headingId = useId();
  const spreadId = useId();
  const preview = useRef<HTMLDivElement>(null);
  const userChose = useRef(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const anchor = preview.current;
    if (!anchor || typeof IntersectionObserver === "undefined"
      || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const observer = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting && entry.intersectionRatio >= 0.4)) return;
      if (!userChose.current) setOpen(true);
      observer.disconnect();
    }, { threshold: 0.4 });
    observer.observe(anchor);
    return () => observer.disconnect();
  }, []);

  return (
    <section className={`${className} pb-12 sm:pb-16`} aria-labelledby={headingId}>
      <div className="grid min-w-0 gap-5 rounded-[1.75rem] bg-md-surface-container p-4 sm:p-7 lg:grid-cols-[minmax(0,0.65fr)_minmax(0,1.35fr)] lg:items-center lg:gap-8">
        <div>
          <h2 id={headingId} className="font-display text-balance text-2xl font-semibold tracking-tight sm:text-3xl">Picture your commentary in print</h2>
          <p className="mt-3 max-w-prose text-pretty leading-7 text-fg-secondary-elevated">Open the sample book to see verse-by-verse notes in a two-column layout, with chapter headings and boxed study notes.</p>
          <button type="button" aria-expanded={open} aria-controls={spreadId}
            className={`${accountSecondaryButtonClass} mt-4 w-fit`}
            onClick={() => { userChose.current = true; setOpen(current => !current); }}>
            {open ? <BookOpenText aria-hidden="true" className="size-4" /> : <BookOpen aria-hidden="true" className="size-4" />}
            {open ? "Close sample book" : "Open sample book"}
          </button>
        </div>
        <figure ref={preview} className="m-0 min-w-0">
          <div className={styles.stage} data-open={open} data-book-preview="">
            <div id={spreadId} className={styles.spread} aria-hidden={!open}
              role="img" aria-label="Sample Genesis commentary in an open book, with two columns per page, gray inset study notes, running heads, and page numbers.">
              {pages.map(page => <div key={page.folio} className={styles.page} aria-hidden="true">
                <div className={styles.runningHead}><span>{page.title}</span><span>{page.folio}</span></div>
                <div className={styles.pageTitle}>{page.subtitle || "The Creation"}</div>
                <div className={styles.columns}>
                  {page.columns.map((column, index) => <div key={index} className={styles.column}>
                    {column.map(([title, body], note) => <div key={title} className={index === 1 && note === 1 ? styles.inset : styles.entry}>
                      <strong>{title}</strong> {body}
                    </div>)}
                  </div>)}
                </div>
              </div>)}
            </div>
            <div className={styles.cover} aria-hidden={open} role="img" aria-label="Book cover titled Your Commentary, with the DrashX mark at the bottom.">
              <span className={styles.coverKicker}>A study edition</span>
              <span className={styles.coverTitle}>Your<br />Commentary</span>
              <span className={styles.coverRule} />
              <span aria-hidden="true" className={styles.mark} />
            </div>
          </div>
          <figcaption className="mt-2 text-center text-xs leading-5 text-fg-secondary">Illustrative spread with sample writing. Your export layout may differ.</figcaption>
        </figure>
      </div>
    </section>
  );
}
