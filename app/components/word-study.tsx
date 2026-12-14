"use client";

import { X } from "lucide-react";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
  type RefObject,
} from "react";
import { createPortal } from "react-dom";
import { tokenHasEntry, type LexiconToken } from "@/lib/lexicon-types";
import { renderedWords } from "@/lib/rendered-words";

type Lang = "he" | "grc";

type ActiveWord = {
  osisId: string;
  position: number;
  surface: string;
  lang: Lang;
  rect: DOMRect;
};

type WordStudyApi = {
  active: ActiveWord | null;
  open: (word: ActiveWord) => void;
  close: () => void;
  scheduleClose: () => void;
  cancelClose: () => void;
};

const WordStudyContext = createContext<WordStudyApi | null>(null);

const resolvedTokens = new Map<string, LexiconToken[]>();
const pendingTokens = new Map<string, Promise<LexiconToken[]>>();

function loadTokens(osisId: string): Promise<LexiconToken[]> {
  const ready = resolvedTokens.get(osisId);
  if (ready) return Promise.resolve(ready);
  const pending = pendingTokens.get(osisId);
  if (pending) return pending;
  const request = fetch(`/api/read/tokens/${encodeURIComponent(osisId)}`)
    .then(async (response) => {
      if (!response.ok) throw new Error("Could not load lexicon entries.");
      const body = (await response.json()) as { tokens?: LexiconToken[] };
      const tokens = body.tokens ?? [];
      resolvedTokens.set(osisId, tokens);
      return tokens;
    })
    .finally(() => {
      pendingTokens.delete(osisId);
    });
  pendingTokens.set(osisId, request);
  return request;
}

function useNarrowScreen(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia("(max-width: 639px)");
      media.addEventListener("change", onChange);
      return () => media.removeEventListener("change", onChange);
    },
    () => window.matchMedia("(max-width: 639px)").matches,
    () => true,
  );
}

function finePointer(): boolean {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

export function WordStudy({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<ActiveWord | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const closeTimer = useRef<number | null>(null);
  const narrow = useNarrowScreen();

  const cancelClose = useCallback(() => {
    if (closeTimer.current != null) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  }, []);

  const close = useCallback(() => {
    cancelClose();
    setActive(null);
  }, [cancelClose]);

  const scheduleClose = useCallback(() => {
    cancelClose();
    closeTimer.current = window.setTimeout(() => setActive(null), 220);
  }, [cancelClose]);

  useEffect(() => {
    if (!active) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") close();
    }
    function onPointerDown(event: PointerEvent) {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest("[data-word-study], [data-word-popover]")) return;
      close();
    }
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointerDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointerDown);
    };
  }, [active, close]);

  useEffect(() => {
    if (!active || narrow) return;
    const onScroll = () => close();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [active, narrow, close]);

  useEffect(() => () => cancelClose(), [cancelClose]);

  const api: WordStudyApi = {
    active,
    open: setActive,
    close,
    scheduleClose,
    cancelClose,
  };

  return (
    <WordStudyContext.Provider value={api}>
      {children}
      {active ? (
        <WordPopover key={active.osisId} word={active} narrow={narrow} popoverRef={popoverRef} />
      ) : null}
    </WordStudyContext.Provider>
  );
}

function useWordStudy(): WordStudyApi {
  const api = useContext(WordStudyContext);
  if (!api) throw new Error("Original words are outside the reader");
  return api;
}

export function OriginalWords({
  osisId,
  original,
  dir,
  lang,
  className,
}: {
  osisId: string;
  original: string;
  dir: "rtl" | "ltr";
  lang: Lang;
  className: string;
}) {
  const words = renderedWords(original);
  return (
    <p dir={dir} lang={lang} className={className}>
      {words.map((word, position) => (
        <span key={position}>
          {position > 0 ? " " : null}
          <WordButton osisId={osisId} position={position} word={word} lang={lang} />
        </span>
      ))}
    </p>
  );
}

function WordButton({
  osisId,
  position,
  word,
  lang,
}: {
  osisId: string;
  position: number;
  word: string;
  lang: Lang;
}) {
  const study = useWordStudy();
  const ref = useRef<HTMLButtonElement>(null);
  const selected = study.active?.osisId === osisId && study.active.position === position;

  function openFrom(element: HTMLElement) {
    study.cancelClose();
    study.open({
      osisId,
      position,
      surface: word,
      lang,
      rect: element.getBoundingClientRect(),
    });
  }

  return (
    <button
      ref={ref}
      type="button"
      data-word-study
      lang={lang}
      aria-expanded={selected}
      aria-controls={selected ? "word-study-popover" : undefined}
      className={`inline cursor-pointer border-0 bg-transparent p-0 text-inherit font-[inherit] text-[length:inherit] leading-[inherit] touch-manipulation focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-500 ${selected ? "rounded-sm bg-zinc-200 dark:bg-zinc-800" : ""}`}
      onPointerEnter={(event) => {
        if (event.pointerType !== "mouse") return;
        openFrom(event.currentTarget);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType !== "mouse") return;
        study.scheduleClose();
      }}
      onClick={() => {
        const element = ref.current;
        if (!element) return;
        if (finePointer()) {
          openFrom(element);
          return;
        }
        if (selected) study.close();
        else openFrom(element);
      }}
      onFocus={(event) => {
        if (!event.currentTarget.matches(":focus-visible")) return;
        openFrom(event.currentTarget);
      }}
      onBlur={(event) => {
        const next = event.relatedTarget;
        if (!(next instanceof Element)) return;
        if (next.closest("[data-word-study], [data-word-popover]")) return;
        study.close();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        study.close();
      }}
    >
      {/* Vowels and cantillation can change later inside this span. The button stays the word. */}
      <span>{word}</span>
    </button>
  );
}

const FIELDS: Array<{ key: keyof LexiconToken; label: string; source: boolean }> = [
  { key: "lemma", label: "Lemma", source: true },
  { key: "root", label: "Root", source: true },
  { key: "prefixes", label: "Prefixes", source: true },
  { key: "suffixes", label: "Suffixes", source: true },
  { key: "partOfSpeech", label: "Part of speech", source: false },
  { key: "gender", label: "Gender", source: false },
  { key: "number", label: "Number", source: false },
  { key: "person", label: "Person", source: false },
  { key: "tenseOrStem", label: "Tense / stem", source: false },
  { key: "gloss", label: "Gloss", source: false },
  { key: "lexiconId", label: "Strong's", source: false },
  { key: "morphCode", label: "Morph", source: false },
];

function WordPopover({
  word,
  narrow,
  popoverRef,
}: {
  word: ActiveWord;
  narrow: boolean;
  popoverRef: RefObject<HTMLDivElement | null>;
}) {
  const study = useWordStudy();
  const cached = resolvedTokens.get(word.osisId) ?? null;
  const [status, setStatus] = useState<"loading" | "ready" | "error">(cached ? "ready" : "loading");
  const [tokens, setTokens] = useState<LexiconToken[] | null>(cached);

  useEffect(() => {
    if (resolvedTokens.has(word.osisId)) return;
    let cancelled = false;
    loadTokens(word.osisId).then(
      (rows) => {
        if (cancelled) return;
        setTokens(rows);
        setStatus("ready");
      },
      () => {
        if (!cancelled) setStatus("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [word.osisId]);

  const token = tokens?.find((item) => item.position === word.position) ?? null;
  const place = popoverStyle(word.rect, narrow);

  const dialog = (
    <div
      ref={popoverRef}
      id="word-study-popover"
      role="dialog"
      aria-label={`Lexicon entry for ${word.surface}`}
      data-word-popover
      style={place.style}
      className={`fixed z-40 border-zinc-200 bg-white text-sm text-zinc-900 shadow-lg dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100 ${narrow ? "inset-x-0 bottom-0 max-h-[70vh] overflow-auto border-t p-4 pb-[max(1rem,env(safe-area-inset-bottom))]" : "max-h-80 w-80 overflow-auto rounded border p-4"}`}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") study.cancelClose();
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") study.scheduleClose();
      }}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <p lang={word.lang} dir={word.lang === "he" ? "rtl" : "ltr"} className="text-2xl leading-snug">
          {word.surface}
        </p>
        <button type="button" className="rounded p-1 text-zinc-500" aria-label="Close" onClick={() => study.close()}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {status === "loading" ? <EntrySkeleton /> : null}
      {status === "error" ? <p className="text-zinc-500">The lexicon entry could not be loaded.</p> : null}
      {status === "ready" && !tokenHasEntry(token) ? (
        <p className="text-zinc-500">No lexicon entry for this word.</p>
      ) : null}
      {status === "ready" && tokenHasEntry(token) && token ? <EntryFields token={token} lang={word.lang} /> : null}
    </div>
  );

  return createPortal(dialog, document.body);
}

function EntrySkeleton() {
  return (
    <div className="flex flex-col gap-2" aria-busy="true" aria-label="Loading lexicon entry">
      <div className="h-4 w-3/4 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-full animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
      <div className="h-4 w-2/3 animate-pulse rounded bg-zinc-200 dark:bg-zinc-800" />
    </div>
  );
}

function EntryFields({ token, lang }: { token: LexiconToken; lang: Lang }) {
  return (
    <dl className="flex flex-col gap-2">
      {FIELDS.map((field) => {
        const value = token[field.key];
        if (typeof value !== "string" || value.length === 0) return null;
        const script = field.source
          ? { lang, dir: lang === "he" ? ("rtl" as const) : ("ltr" as const) }
          : undefined;
        return (
          <div key={field.key} className="grid grid-cols-[7.5rem_1fr] gap-2">
            <dt className="text-zinc-500">{field.label}</dt>
            <dd {...script}>{value}</dd>
          </div>
        );
      })}
    </dl>
  );
}

function popoverStyle(rect: DOMRect, narrow: boolean): { style?: { top: number; left: number; maxHeight: number } } {
  if (narrow) return {};
  const width = 320;
  const margin = 8;
  const preferred = 320;
  const spaceBelow = window.innerHeight - rect.bottom - margin;
  const spaceAbove = rect.top - margin;
  const below = spaceBelow >= 160 || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(120, Math.min(preferred, below ? spaceBelow : spaceAbove));
  const top = below ? rect.bottom + margin : Math.max(margin, rect.top - margin - maxHeight);
  const left = Math.min(Math.max(margin, rect.left), Math.max(margin, window.innerWidth - width - margin));
  return { style: { top, left, maxHeight } };
}
