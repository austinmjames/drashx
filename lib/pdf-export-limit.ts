import type { PrintSection } from "./project-export-content";
import { DEFAULT_HARDCOVER_TRIM_INDEX } from "./print";
import type { ExportOptions } from "./project-export-options";

/** #806: how many finished book PDFs this account has left this month. Null means there is no limit. */
export type PdfAllowance = { limit: number; used: number; resetsOn: string };
export const pdfAllowanceHeader = "X-DrashX-Pdf-Exports";
/** `attempt` names one build, so builds of the same book running side by side never touch each other's place. */
export type PdfClaim = { allowed: boolean; busy: boolean; attempt: string | null; allowance: PdfAllowance | null };

export function decodePdfAllowance(value: unknown): PdfAllowance | null {
  if (!value || typeof value !== "object") return null;
  const row = value as Record<string, unknown>;
  if (row.limited !== true || !Number.isSafeInteger(row.limit) || (row.limit as number) < 1 || !Number.isSafeInteger(row.used) || (row.used as number) < 0 ||
    typeof row.resets_on !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(row.resets_on)) return null;
  return { limit: row.limit as number, used: row.used as number, resetsOn: row.resets_on };
}

/** Reads the count sent back with a finished file. */
export function readPdfAllowance(header: string | null): PdfAllowance | null {
  try {
    const row = JSON.parse(header ?? "null") as PdfAllowance | null;
    return row && decodePdfAllowance({ limited: true, limit: row.limit, used: row.used, resets_on: row.resetsOn });
  } catch { return null; }
}

/** An unreadable answer never stops someone exporting their own work. */
export function decodePdfClaim(value: unknown): PdfClaim {
  const allowance = decodePdfAllowance(value);
  const row = (value ?? {}) as { allowed?: unknown; busy?: unknown; attempt?: unknown };
  return { allowed: !allowance || row.allowed !== false, busy: !!allowance && row.busy === true, allowance,
    attempt: allowance && typeof row.attempt === "string" && /^[0-9a-f-]{36}$/.test(row.attempt) ? row.attempt : null };
}

const resetDay = (allowance: PdfAllowance) => new Intl.DateTimeFormat("en", { month: "long", day: "numeric", timeZone: "UTC" }).format(new Date(allowance.resetsOn + "T00:00:00Z"));
export function pdfAllowanceText(allowance: PdfAllowance): string {
  const left = Math.max(0, allowance.limit - allowance.used);
  return left ? `${left} of ${allowance.limit} PDF exports left this month.` : `You have used this month’s ${allowance.limit} PDF exports. They reset on ${resetDay(allowance)}.`;
}

/** Free PDFs have one size. The project's saved choices are left alone. */
export const freePdfOptions = (options: ExportOptions): ExportOptions => ({ ...options, trim: DEFAULT_HARDCOVER_TRIM_INDEX, drashxColophon: undefined });

const credit = { html: `<p style="font-size:0.85em">Created with DrashX · <a href="https://drashx.com/" style="color:inherit;text-decoration:underline">drashx.com</a></p>`, notes: [] };
/** Adds the Free credit to the copyright page, or to the title page when the book has none. Both are named by the code that
 * writes them, so no other opening page, article or part of the book can receive it. */
export function withFreePdfCredit(sections: PrintSection[]): PrintSection[] {
  const target = sections.find(section => section.opening === "copyright") ?? sections.find(section => section.opening === "title");
  return sections.map(section => section === target ? { ...section, blocks: [...section.blocks, credit] } : section);
}
