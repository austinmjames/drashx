"use client";
import { DisclosureSummary } from "@/app/components/disclosure-summary";
import { FormLock } from "@/app/components/form-lock";
import { SearchField } from "@/app/components/search-field";
import { IconAction } from "@/app/components/icon-action";
import { infoPillClass } from "@/app/components/neutral-pill";
import { inputClass as input, fieldClass } from "@/app/components/form-field";
import { Copy, Pencil, Trash2 } from "lucide-react";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { AddAction, actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusNotice } from "@/app/components/status-notice";
import { citationSearchKey } from "@/lib/citation-picker";
import { CITATION_LIMITS, heldSourceNames, missingCitationFields, NEWER_SOURCES_OFFERED, type CitationKind, type CitationRecord } from "@/lib/citation-records";
import { GLOSSARY_NOTE_LIMIT, splitTags, type GlossaryEntry } from "@/lib/glossary-entries";
import { DOCUMENT_ITEM_LIMIT, languageName, normalizeDocument, TERM_LANGUAGES, textDirection, type DocumentBodies, type ProjectDocument } from "@/lib/project-tools";
import { bibliographyHtml, formatSources, noteHtml, stylesOffered, type CitationStyle } from "@/lib/source-formatting";
import type { StyleGuideEntry } from "@/lib/style-guide-entries";
import { saveDocument } from "./actions";
import { PasteSources } from "./paste-sources";

type Kind = "sources" | "glossary" | "style_guide";
type Entry = CitationRecord | GlossaryEntry | StyleGuideEntry;
type Values = Record<string, string>;
type Field = { key: string; label: string; help?: string; max: number; long?: boolean; required?: boolean; type?: "url" | "date"; numeric?: boolean; /** Under "More details". */ more?: boolean };

const KINDS = [{ value: "book", label: "Book" }, { value: "chapter", label: "Essay in a book" }, { value: "article", label: "Article" }, { value: "web", label: "Web page" }] as const;
const text = CITATION_LIMITS.text;
const nameHelp = "One per line, family name first, such as Buber, Martin.";
const people = (more?: boolean): Field[] => [{ key: "editors", label: "Editors", help: "One per line, like authors.", max: 4000, long: true, more }, { key: "translators", label: "Translators", help: "One per line, like authors.", max: 4000, long: true, more: true }];
const publisher: Field[] = [{ key: "publisher", label: "Publisher", max: text }, { key: "place", label: "Place", max: text }];
const edition: Field[] = [{ key: "edition", label: "Edition", max: text, more: true }, { key: "series", label: "Series and number", max: text, more: true }, { key: "isbn", label: "ISBN", max: 20, more: true }];
const sourceFields: Record<CitationKind, Field[]> = {
  book: [...publisher, ...people(true), ...edition],
  chapter: [{ key: "containerTitle", label: "Book title", max: text }, ...people(), { key: "pages", label: "Pages", max: text }, ...publisher, ...edition, { key: "doi", label: "DOI", max: text, more: true }],
  article: [{ key: "containerTitle", label: "Journal", max: text }, { key: "volume", label: "Volume", max: text }, { key: "issue", label: "Issue", max: text }, { key: "pages", label: "Pages", max: text }, { key: "doi", label: "DOI", max: text }],
  web: [{ key: "url", label: "Web address", max: CITATION_LIMITS.url, type: "url" }, { key: "siteName", label: "Site name", max: text }, { key: "accessed", label: "Date accessed", max: 10, type: "date" }],
};
const labels: Record<Kind, { one: string; add: string; empty: string; search: string }> = {
  sources: { one: "source", add: "Add source", empty: "No sources yet.", search: "Search sources" },
  glossary: { one: "term", add: "Add term", empty: "No terms yet.", search: "Search terms" },
  style_guide: { one: "rule", add: "Add rule", empty: "No rules yet.", search: "Search rules" },
};
/** The newer details show only where a saved source already has them, until they are offered to everyone. */
const detailsFor = (values: Values): Field[] => {
  const fields = sourceFields[values.kind as CitationKind];
  return NEWER_SOURCES_OFFERED ? fields : fields.filter(({ key }) => values.kind === "chapter" || !["editors", "translators", "series"].includes(key) || key in values).map(field => ({ ...field, more: false }));
};
function fieldsFor(kind: Kind, values: Values): Field[] {
  if (kind === "sources") return [
    { key: "title", label: "Title", max: CITATION_LIMITS.title, required: true },
    { key: "authors", label: "Authors", help: nameHelp, max: 4000, long: true },
    { key: "year", label: "Year", max: 4, numeric: true }, ...detailsFor(values),
    { key: "note", label: "Private note", help: "Not printed in the bibliography.", max: CITATION_LIMITS.note, long: true },
  ];
  if (kind === "glossary") return [
    { key: "term", label: "Original term", max: 200, required: true },
    { key: "translation", label: "Translation", help: "Separate accepted alternatives with semicolons.", max: 500, required: true },
    { key: "context", label: "Context", help: "Where this meaning applies, if it has more than one.", max: 200 },
    { key: "tags", label: "Tags", help: "Separate tags with commas.", max: 500 },
    { key: "note", label: "Note", max: GLOSSARY_NOTE_LIMIT, long: true },
  ];
  return [
    { key: "term", label: "Term", max: 200, required: true }, { key: "rendering", label: "Rendering", help: "Separate accepted alternatives with semicolons.", max: 500, required: true },
    { key: "example", label: "Example", max: 2000, long: true }, { key: "note", label: "Note", max: 2000, long: true },
  ];
}
function toValues(kind: Kind, entry: Entry | null): Values {
  if (!entry) return kind === "sources" ? { kind: "book" } : kind === "glossary" ? { locale: "he", caseRule: "ignore" } : { language: "he" };
  return Object.fromEntries(Object.entries(entry).flatMap(([key, value]) => value === null || value === undefined ? [] : [[key, Array.isArray(value) ? value.join(key === "tags" ? ", " : "\n") : String(value)]]));
}
const nameLines = (value = "") => value.split("\n").map(name => name.trim()).filter(Boolean);
function toEntry(kind: Kind, values: Values, id: string): Record<string, unknown> {
  const kept = Object.fromEntries(fieldsFor(kind, values).flatMap(({ key }) => values[key]?.trim() ? [[key, values[key]]] : [])) as Record<string, unknown>;
  if (kind === "sources") return { ...kept, kind: values.kind, authors: nameLines(values.authors), ...(kept.editors ? { editors: nameLines(values.editors) } : {}), ...(kept.translators ? { translators: nameLines(values.translators) } : {}) };
  if (kind === "glossary") return { term: "", translation: "", ...kept, id, locale: values.locale, caseRule: values.caseRule, tags: splitTags(values.tags ?? "") };
  return { term: "", rendering: "", ...kept, language: values.language };
}
/** What a person can see, so a search never matches an id or a language code. */
const searchText = (entry: Entry) => {
  const { locale, language, ...rest } = entry as Record<string, unknown>;
  const words = Object.entries(rest).flatMap(([key, value]) => key === "id" || key === "caseRule" ? [] : value);
  return citationSearchKey([...words, ...[locale, language].flatMap(code => typeof code === "string" ? languageName(code) : [])].join("\n"));
};

export function DocumentList({ project, kind, initial }: { project: number; kind: Kind; initial: ProjectDocument<DocumentBodies[Kind]> }) {
  const [saved, setSaved] = useState({ body: initial.body as Entry[], revision: initial.revision });
  const [editing, setEditing] = useState<{ index: number | null; values: Values } | null>(null);
  const [query, setQuery] = useState(""), [style, setStyle] = useState<CitationStyle>("author-date");
  const [pasting, setPasting] = useState(false), pasteButton = useRef<HTMLButtonElement>(null), pasted = useRef(false);
  const [pending, setPending] = useState(false), [error, setError] = useState("");
  const { confirm, confirmationDialog } = useActionConfirmation();
  const addButton = useRef<HTMLButtonElement>(null), list = useRef<HTMLElement>(null), words = labels[kind];
  // When the form closes, the keyboard goes back to the button that opened it.
  const opener = useRef<number | null | undefined>(undefined);
  useEffect(() => {
    if (editing) { opener.current = editing.index; return; }
    if (opener.current === undefined) return;
    const edit = opener.current === null ? null : list.current?.querySelector<HTMLElement>(`[data-edit-item="${opener.current}"]`);
    opener.current = undefined;
    (edit ?? addButton.current)?.focus({ preventScroll: true });
  }, [editing]);
  useEffect(() => {
    if (!pasting && pasted.current) pasteButton.current?.focus({ preventScroll: true });
    pasted.current = pasting;
  }, [pasting]);
  const formatted = useMemo(() => kind === "sources" ? formatSources(saved.body as CitationRecord[], style) : [], [kind, saved.body, style]);
  const order = kind === "sources" ? formatted.map(row => saved.body.indexOf(row.source)) : saved.body.map((_, i) => i);
  const wanted = citationSearchKey(query).split(" ").filter(Boolean);
  const shown = order.filter(i => { const haystack = searchText(saved.body[i]); return wanted.every(word => haystack.includes(word)); });

  async function save(body: unknown[], done: string) {
    const checked = normalizeDocument(kind, body);
    if (checked.problem) { setError(checked.problem); return false; }
    setPending(true); setError("");
    const result = await saveDocument(project, kind, "", saved.revision, checked.body).catch(() => ({ error: "Your changes were not saved. Try again." } as { error: string; revision?: number; body?: unknown[] }));
    setPending(false);
    if (result.error || !result.revision || !result.body) { setError(result.error ?? "Your changes were not saved. Try again."); return false; }
    setSaved({ body: result.body as Entry[], revision: result.revision });
    showActionToast(done);
    return true;
  }
  async function submit() {
    if (!editing || pending) return;
    const existing = editing.index === null ? null : saved.body[editing.index];
    const entry = toEntry(kind, editing.values, (existing as GlossaryEntry | null)?.id ?? crypto.randomUUID());
    const next = editing.index === null ? [...saved.body, entry] : saved.body.map((item, i) => i === editing.index ? entry : item);
    if (await save(next, `${words.one[0].toUpperCase()}${words.one.slice(1)} saved.`)) setEditing(null);
  }
  async function add(records: CitationRecord[]) {
    if (await save([...saved.body, ...records], records.length === 1 ? "Source added." : `${records.length.toLocaleString("en")} sources added.`)) setPasting(false);
  }
  async function remove(index: number, name: string) {
    if (await confirm({ title: `Delete this ${words.one}?`, description: name, action: `Delete ${words.one}`, destructive: true }) && await save(saved.body.filter((_, i) => i !== index), `${words.one[0].toUpperCase()}${words.one.slice(1)} deleted.`)) addButton.current?.focus({ preventScroll: true });
  }
  async function copy(value: string, message: string, html?: string | null) {
    try {
      // Some browsers can only copy plain text.
      if (html && typeof ClipboardItem !== "undefined" && navigator.clipboard.write) await navigator.clipboard.write([new ClipboardItem({ "text/plain": new Blob([value], { type: "text/plain" }), "text/html": new Blob([html], { type: "text/html" }) })]);
      else await navigator.clipboard.writeText(value);
      showActionToast(message);
    } catch { showActionToast("Copying is blocked in this browser.", "error"); }
  }
  const set = (key: string, value: string) => { setEditing(now => now && { ...now, values: { ...now.values, [key]: value } }); setError(""); };
  const language = editing ? (kind === "glossary" ? editing.values.locale : editing.values.language) ?? "" : "";
  const languages = TERM_LANGUAGES.some(item => item.value === language) || !language ? TERM_LANGUAGES : [...TERM_LANGUAGES, { value: language, label: language }];

  const fields = editing ? fieldsFor(kind, editing.values) : [], later = fields.filter(field => field.more);
  // What is already filled in is never hidden. Judged by what was saved, so typing opens and closes nothing.
  const opened = editing?.index == null ? null : saved.body[editing.index] as Entry;
  const row = ({ key, label, help, max, long, required, type, numeric, more }: Field, i: number) => <label key={key} className={`${fieldClass}${long || key === "title" || type === "url" ? " sm:col-span-2" : ""}`}>
      <span>{label}{required && <span className="font-normal text-fg-secondary"> (required)</span>}</span>
        {long ? <textarea className={input} dir="auto" rows={key === "authors" || key === "editors" || key === "translators" ? 2 : 3} maxLength={max} value={editing!.values[key] ?? ""} aria-describedby={help && `help-${key}`} onChange={event => set(key, event.target.value)} /> :
        <input className={input} dir={type ? "ltr" : "auto"} type={type ?? "text"} inputMode={numeric ? "numeric" : undefined} autoFocus={i === 0 && !more} required={required} maxLength={max} value={editing!.values[key] ?? ""} aria-describedby={help && `help-${key}`} onChange={event => set(key, event.target.value)} />}
        {help && <span id={`help-${key}`} className="text-xs font-normal text-fg-secondary">{help}</span>}
    </label>;
  const form = editing && <form className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-4" aria-label={editing.index === null ? words.add : `Edit ${words.one}`} onSubmit={event => { event.preventDefault(); void submit(); }}>
    <FormLock pending={pending}>{kind === "sources" ? <div className={fieldClass}><span>Type</span><SelectMenu fullWidth label="Source type" value={editing.values.kind as CitationKind} options={KINDS.filter(({ value }) => value !== "chapter" || NEWER_SOURCES_OFFERED || (opened as CitationRecord | null)?.kind === "chapter")} onChange={value => set("kind", value)} /></div> :
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <div className={fieldClass}><span>Language</span><SelectMenu fullWidth label="Language of the term" value={language} options={languages} onChange={value => set(kind === "glossary" ? "locale" : "language", value)} /></div>
        {kind === "glossary" && <div className={fieldClass}><span>Capital letters</span><SelectMenu fullWidth label="Capital letters" value={editing.values.caseRule === "exact" ? "exact" : "ignore"} options={[{ value: "ignore", label: "Do not matter" }, { value: "exact", label: "Must match" }]} onChange={value => set("caseRule", value)} /></div>}
      </div>}
    <div className="grid min-w-0 gap-3 sm:grid-cols-2">
      {fields.filter(field => !field.more).map(row)}
    </div>
    {later.length > 0 && <details key={editing.index ?? "new"} open={later.some(({ key }) => opened?.[key as keyof Entry])} className="min-w-0"><DisclosureSummary>More details</DisclosureSummary><div className="grid min-w-0 gap-3 pt-1 sm:grid-cols-2">{later.map(row)}</div></details>}
    </FormLock>
    {error && <StatusNotice tone="error">{error}</StatusNotice>}
    <div className="flex flex-wrap justify-end gap-2">
      <button type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={() => { setEditing(null); setError(""); }}>Cancel</button>
      <IconAction action="save" label={`Save ${words.one}`} pending={pending} />
    </div>
  </form>;

  const actions = (index: number, name: string) => initial.canEdit && <div className="flex shrink-0">
    <button type="button" className={actionButtonClass("quiet", true)} data-edit-item={index} aria-label={`Edit ${name}`} title={`Edit ${words.one}`} disabled={pending} onClick={() => { setError(""); setPasting(false); setEditing({ index, values: toValues(kind, saved.body[index]) }); }}><Pencil aria-hidden="true" className="size-4" /></button>
    <button type="button" className={actionButtonClass("quiet", true)} aria-label={`Delete ${name}`} title={`Delete ${words.one}`} disabled={pending} onClick={() => void remove(index, name)}><Trash2 aria-hidden="true" className="size-4" /></button>
  </div>;

  return <section ref={list} aria-label={`Project ${words.one}s`} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3">
    {confirmationDialog}
    <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
      {kind === "sources" && saved.body.length > 0 ? <div className={`${fieldClass} w-52 max-w-full`}><span>Citation style</span><SelectMenu fullWidth label="Citation style" value={style} options={stylesOffered()} onChange={setStyle} /></div> : <p className="text-sm text-fg-secondary">{saved.body.length ? `${saved.body.length} ${words.one}${saved.body.length === 1 ? "" : "s"}` : initial.held ? "" : words.empty}</p>}
      {initial.canEdit && !editing && !pasting && <div className="ms-auto flex flex-wrap justify-end gap-2">
        {kind === "sources" && <button ref={pasteButton} type="button" className={actionButtonClass("quiet")} disabled={pending} onClick={() => { setError(""); setPasting(true); }}>Paste citations</button>}
        <AddAction ref={addButton} label={words.add} variant="primary" disabled={pending} onClick={() => { setError(""); setEditing({ index: null, values: toValues(kind, null) }); }} />
      </div>}
    </div>
    {editing?.index === null && form}
    {pasting && <PasteSources existing={saved.body as CitationRecord[]} room={DOCUMENT_ITEM_LIMIT.sources - saved.body.length - (initial.held?.length ?? 0)} pending={pending} error={error} onChange={() => setError("")} onCancel={() => { setPasting(false); setError(""); }} onSave={records => void add(records)} />}
    {!editing && !pasting && error && <StatusNotice tone="error">{error}</StatusNotice>}
    {initial.held && <StatusNotice tone="warning">{initial.held.length === 1 ? "One source can’t be shown here. It is kept exactly as it was saved:" : `${initial.held.length} sources can’t be shown here. They are kept exactly as they were saved:`} {heldSourceNames(initial.held).slice(0, 5).map((name, i) => <Fragment key={i}>{i > 0 && "; "}<bdi>{name}</bdi></Fragment>)}{initial.held.length > 5 && `; and ${initial.held.length - 5} more`}</StatusNotice>}
    {saved.body.length > (kind === "glossary" ? 1 : 8) && <SearchField live label={words.search} value={query} onChange={event => setQuery(event.target.value)} />}
    {saved.body.length > 0 && !shown.length && <p role="status" className="text-sm text-fg-secondary">Nothing matches your search.</p>}
    {shown.length > 0 && <ul className="min-w-0 divide-y divide-border-subtle overflow-hidden rounded-2xl bg-md-surface-container">
      {shown.map(index => {
        if (editing?.index === index) return <li key={index}>{form}</li>;
        if (kind === "sources") {
          const row = formatted.find(item => item.source === saved.body[index])!, missing = missingCitationFields(row.source);
          return <li key={row.source.id} className="flex min-w-0 flex-wrap items-start gap-x-2 px-4 py-2">
            <div className="min-w-0 flex-[1_1_14rem] py-2 wrap-anywhere"><p dir="auto">{row.runs ? row.runs.map((run, i) => run.italic ? <em key={i}>{run.text}</em> : run.text) : row.reference}</p>
              {missing.length > 0 && <p className="text-sm text-fg-secondary">Missing: {missing.map(field => ({ authors: "author", publisher: "publisher", year: "year", containerTitle: row.source.kind === "chapter" ? "book title" : "journal", url: "web address", accessed: "date accessed" } as Record<string, string>)[field] ?? field).join(", ")}</p>}
              {row.source.note && <p dir="auto" className="text-sm whitespace-pre-wrap text-fg-secondary">{row.source.note}</p>}</div>
            <div className="ms-auto flex shrink-0"><button type="button" className={actionButtonClass("quiet", true)} aria-label={`Copy citation for ${row.source.title}`} title="Copy citation" onClick={() => void copy(row.inText, "Citation copied.", noteHtml(row))}><Copy aria-hidden="true" className="size-4" /></button>{actions(index, row.source.title)}</div>
          </li>;
        }
        const term = saved.body[index] as GlossaryEntry | StyleGuideEntry, lang = "locale" in term ? term.locale : term.language, tags = "locale" in term ? term.tags ?? [] : [], extra = "locale" in term ? [term.context, term.note, term.caseRule === "exact" && "Capital letters must match"] : [term.example, term.note];
        return <li key={index} className="flex min-w-0 items-start gap-2 px-4 py-2">
          <div className="min-w-0 flex-1 py-2 wrap-anywhere"><p><bdi lang={lang} dir={textDirection(lang)} className="font-semibold">{term.term}</bdi> <span className="text-xs text-fg-secondary">{languageName(lang)}</span></p>
            <p dir="auto">{"translation" in term ? term.translation : term.rendering}</p>
            {extra.filter(Boolean).map(line => <p key={String(line)} dir="auto" className="text-sm whitespace-pre-wrap text-fg-secondary">{line}</p>)}
            {tags.length > 0 && <ul aria-label="Tags" className="mt-1 flex min-w-0 flex-wrap gap-1">{tags.map(tag => <li key={tag} className={infoPillClass}><bdi className="min-w-0 wrap-anywhere">{tag}</bdi></li>)}</ul>}</div>
          {actions(index, term.term)}
        </li>;
      })}
    </ul>}
    {kind === "sources" && saved.body.length > 0 && <div className="flex min-w-0 flex-wrap items-center gap-2">
      <button type="button" className={actionButtonClass("tonal")} onClick={() => void copy(formatted.map(row => row.reference).join("\n"), "Bibliography copied.", bibliographyHtml(saved.body as CitationRecord[], style))}><Copy aria-hidden="true" className="size-4" />Copy bibliography</button>
      <p className="text-sm text-fg-secondary">To print it, turn on a bibliography in Export.</p>
    </div>}
  </section>;
}
