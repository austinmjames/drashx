"use client";

import { useState } from "react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { StatusNotice } from "@/app/components/status-notice";

type Preview = { verses: number; matched: number; missing: number; sample: string[] };

export function TranslationExchange({ slug, books, canImport }: {
  slug: string;
  books: { slug: string; title: string }[];
  canImport: boolean;
}) {
  const [book, setBook] = useState(books[0]?.slug ?? "");
  const [format, setFormat] = useState<"usfm" | "usx">("usfm");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function send(form: HTMLFormElement, confirm: boolean) {
    setPending(true);
    setMessage("");
    const data = new FormData(form);
    data.set("confirm", confirm ? "1" : "0");
    const response = await fetch(`/api/projects/${encodeURIComponent(slug)}/translation-import`, { method: "POST", body: data });
    const body = await response.json() as { error?: string; preview?: Preview; saved?: number };
    setPending(false);
    if (!response.ok || body.error) { setMessage(body.error || "The file could not be read."); return; }
    if (body.preview) setPreview(body.preview);
    if (body.saved != null) { setPreview(null); setMessage(`Saved ${body.saved} verse translations.`); }
  }

  if (!books.length) return null;
  return <section aria-labelledby="translation-exchange-title" className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-4">
    <h2 id="translation-exchange-title" className="font-semibold">USFM and USX</h2>
    <p className="text-sm text-fg-secondary">Export one project book, or import verse translations from a USFM or USX file. Import changes only verses that already exist in this project.</p>
    <div className="flex min-w-0 flex-wrap gap-2">
      <label className="grid min-w-0 gap-1 text-sm font-medium">Book
        <select className={accountControlClass} value={book} onChange={(event) => setBook(event.target.value)}>
          {books.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-medium">Format
        <select className={accountControlClass} value={format} onChange={(event) => setFormat(event.target.value === "usx" ? "usx" : "usfm")}>
          <option value="usfm">USFM</option>
          <option value="usx">USX</option>
        </select>
      </label>
      <a className={`${accountSecondaryButtonClass} self-end`} href={`/api/projects/${encodeURIComponent(slug)}/translation-export?book=${encodeURIComponent(book)}&format=${format}`}>Export book</a>
    </div>
    {canImport && <form className="grid min-w-0 gap-2" onSubmit={(event) => { event.preventDefault(); void send(event.currentTarget, false); }}>
      <label className="grid min-w-0 gap-1 text-sm font-medium">Import file
        <input className={`${accountControlClass} py-2`} type="file" name="file" accept=".usfm,.usx,.sfm,.xml,text/plain,application/xml" required />
      </label>
      <button type="submit" className={`${accountSecondaryButtonClass} w-fit`} disabled={pending}>{pending ? "Reading file…" : "Preview import"}</button>
      {preview && <div className="grid gap-2">
        <p className="text-sm">{preview.matched} of {preview.verses} verses match this project. {preview.missing} verses are not in the project and will be skipped.</p>
        {preview.sample.length > 0 && <ul className="grid gap-1 text-sm text-fg-secondary">{preview.sample.map((line) => <li key={line}>{line}</li>)}</ul>}
        <button type="button" className={`${accountButtonClass} w-fit`} disabled={pending || preview.matched === 0} onClick={(event) => {
          const form = event.currentTarget.form;
          if (form) void send(form, true);
        }}>Import matched verses</button>
      </div>}
    </form>}
    {message && <StatusNotice tone={message.startsWith("Saved") ? "success" : "error"}>{message}</StatusNotice>}
  </section>;
}
