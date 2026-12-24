// Claude (#195): first slice of EPUB export, a pure package-path and manifest-id planner.
//
// It writes no ZIP and emits no files. It turns an ordered list of content kinds into
// stable, safe container paths and manifest ids. Nothing but a kind and an ordinal ever
// reaches an identifier, so no title, name, project or user data can appear in one.
//
// Rules applied (EPUB 3.3):
// - Packages, 5.3 manifest `item`: `id` must be a valid XML ID (NCName), unique in the package;
//   `href` is a relative URL that resolves inside the container.
// - Open Container Format, 3.3 file paths: no `.`/`..`/empty segments, no backslash, no control
//   characters, no characters from `" * : < > ? \ |`, no trailing period or space, and paths unique
//   when case-folded. We go further and use ASCII-only paths, so Unicode in manuscripts stays in the
//   XHTML content and never in a file name.
// - OCF 4.1: `mimetype` and `META-INF/container.xml` sit at fixed locations at the container root.

export type EpubItemKind = "section" | "chapter";
export type EpubContentItem = { kind: EpubItemKind };

export type EpubManifestEntry = {
  id: string;
  // Path from the container root, for the ZIP writer in a later slice.
  path: string;
  // Relative URL from the package document, for the manifest `href`.
  href: string;
  mediaType: string;
  // Index into the input list; null for fixed package resources.
  sourceIndex: number | null;
};
export type EpubPackagePlan = { mimetypePath: string; containerPath: string; packagePath: string; manifest: EpubManifestEntry[] };

export const EPUB_MAX_ITEMS = 99_999;
const PACKAGE_DIR = "EPUB";
const MIN_DIGITS = 4;
const MAX_PATH_BYTES = 255;
const KIND_PREFIX: Record<EpubItemKind, string> = { section: "s", chapter: "c" };

// Names an OCF path may not contain, plus all C0, DEL and C1 controls.
const FORBIDDEN_CHARS = /["*:<>?\\|\u0000-\u001f\u007f-\u009f]/u;
// ASCII letters, digits, hyphen, underscore and dot only (a conservative subset of what OCF allows).
const SAFE_SEGMENT = /^[A-Za-z0-9][A-Za-z0-9._-]*$/u;
const NCNAME_ASCII = /^[A-Za-z_][A-Za-z0-9._-]*$/u;

export function isSafeEpubPath(path: unknown): path is string {
  if (typeof path !== "string" || !path || path.length > MAX_PATH_BYTES) return false;
  if (FORBIDDEN_CHARS.test(path)) return false;
  // SAFE_SEGMENT must start with a letter or digit, so "." and ".." segments, empty segments
  // (leading "/" or "//") and hidden names are all rejected here.
  return path.split("/").every(segment => SAFE_SEGMENT.test(segment) && !segment.endsWith("."));
}

export function isValidManifestId(id: unknown): id is string {
  return typeof id === "string" && id.length > 0 && id.length <= 64 && NCNAME_ASCII.test(id);
}

function ordinal(n: number, width: number): string {
  return String(n).padStart(width, "0");
}

export function planEpubPackage(items: readonly EpubContentItem[]): EpubPackagePlan {
  if (!Array.isArray(items) || items.length > EPUB_MAX_ITEMS) throw new RangeError("Too many items for one EPUB.");
  const width = Math.max(MIN_DIGITS, String(items.length).length);
  const fixed: EpubManifestEntry[] = [
    { id: "nav", path: `${PACKAGE_DIR}/nav.xhtml`, href: "nav.xhtml", mediaType: "application/xhtml+xml", sourceIndex: null },
    { id: "css", path: `${PACKAGE_DIR}/styles/book.css`, href: "styles/book.css", mediaType: "text/css", sourceIndex: null },
  ];
  const content = items.map((item, index): EpubManifestEntry => {
    const kind: unknown = item?.kind;
    const prefix = typeof kind === "string" && Object.hasOwn(KIND_PREFIX, kind) ? KIND_PREFIX[kind as EpubItemKind] : undefined;
    if (!prefix) throw new TypeError("Unknown EPUB item kind.");
    const name = `${prefix}${ordinal(index + 1, width)}`;
    return { id: name, path: `${PACKAGE_DIR}/text/${name}.xhtml`, href: `text/${name}.xhtml`, mediaType: "application/xhtml+xml", sourceIndex: index };
  });
  const manifest = [...fixed, ...content];
  assertEpubPlan(manifest);
  return { mimetypePath: "mimetype", containerPath: "META-INF/container.xml", packagePath: `${PACKAGE_DIR}/package.opf`, manifest };
}

// Defence in depth: the planner cannot produce these, but a later edit might.
export function assertEpubPlan(manifest: readonly EpubManifestEntry[]): void {
  const ids = new Set<string>();
  const paths = new Set<string>();
  for (const entry of manifest) {
    const foldedPath = entry.path.toLowerCase();
    if (!isValidManifestId(entry.id) || ids.has(entry.id)) throw new Error("EPUB manifest ids must be unique valid XML ids.");
    if (!isSafeEpubPath(entry.path) || paths.has(foldedPath)) throw new Error("EPUB paths must be safe and unique when case-folded.");
    if (!entry.path.startsWith(`${PACKAGE_DIR}/`) || entry.path !== `${PACKAGE_DIR}/${entry.href}`) throw new Error("EPUB href must resolve inside the package directory.");
    ids.add(entry.id);
    paths.add(foldedPath);
  }
}
