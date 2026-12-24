import { isScriptureLicense, type ScriptureLicense, type ScriptureRights } from "@/data/scripture-collections";

export type CatalogWorkRights = {
  slug: string;
  original: ScriptureRights;
  translation: ScriptureRights;
};

function httpsUrl(value: unknown): value is string {
  if (typeof value !== "string" || value.length > 2000 || !value.startsWith("https://")) return false;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !!url.hostname && !url.username && !url.password;
  } catch {
    return false;
  }
}

function parseRights(value: unknown): ScriptureRights | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (!isScriptureLicense(row.license) || typeof row.attribution !== "string" || !row.attribution.trim()) return null;
  if (!httpsUrl(row.sourceUrl) || typeof row.editable !== "boolean") return null;
  return {
    license: row.license as ScriptureLicense,
    attribution: row.attribution.trim(),
    sourceUrl: row.sourceUrl,
    editable: row.editable,
  };
}

/** Catalog rights are structural. A passing row is not a legal clearance. */
export function parseCatalogWorkRights(value: unknown): CatalogWorkRights | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.slug !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(row.slug)) return null;
  const original = parseRights(row.original);
  const translation = parseRights(row.translation);
  if (!original || !translation) return null;
  return { slug: row.slug, original, translation };
}

export function editableCatalogRights(rights: ScriptureRights): boolean {
  return rights.editable && (rights.license === "public-domain" || rights.license === "cc-by-3.0" || rights.license === "cc-by-4.0");
}

/** Guest copy describes the project's reviewed base edition, never a public
 * comparison edition. Missing/conflicting expansion rights fail closed. The
 * existing JPS 1917 and WEB bases predate per-work catalog rights metadata. */
export function editableCatalogBookTranslation(
  book: { work: string; translationLicense?: ScriptureLicense; translationEditable?: boolean },
  work: unknown,
): boolean {
  if (book.translationEditable === false) return false;
  if (work !== undefined) {
    const rights = parseCatalogWorkRights(work);
    return !!rights && rights.slug === book.work &&
      (book.translationLicense === undefined || book.translationLicense === rights.translation.license) &&
      editableCatalogRights(rights.translation);
  }
  // Only the two established, reviewed Bible bases may use the legacy fallback.
  // An expansion must explicitly declare its work rights before promising editing.
  return (book.work === "tanakh" || book.work === "nt") &&
    (book.translationLicense === undefined || book.translationLicense === "public-domain");
}

export type ProjectTranslationEditingStatus = "editable" | "read-only" | "unavailable";

/** The named working-edition and import RPCs currently support only these
 * corpora. Rights to adapt a source do not themselves enable those workflows.
 * Expand alongside the actual server capability (scope tracked in #502). */
const activeProjectTranslationWorks = new Set(["tanakh", "nt"]);

export function projectTranslationEditingStatus(
  book: Parameters<typeof editableCatalogBookTranslation>[0],
  work: unknown,
): ProjectTranslationEditingStatus {
  const rights = parseCatalogWorkRights(work);
  if (book.translationEditable === false ||
      (rights?.slug === book.work && !editableCatalogRights(rights.translation)) ||
      book.translationLicense === "cc-by-nd-4.0") return "read-only";
  if (!editableCatalogBookTranslation(book, work) || !activeProjectTranslationWorks.has(book.work)) return "unavailable";
  return "editable";
}
