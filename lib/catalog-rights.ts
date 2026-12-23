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
