import {safeInternalReturn} from "./auth-return-path";
// These sit beside /projects/[slug], so a project with this address could never be opened.
const reservedProjectSlugs = new Set(["new", "import"]);

export function slugify(title: string) {
  const base = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return reservedProjectSlugs.has(base) ? `${base}-project` : base || "project";
}

export function safeNextPath(value: string | null | undefined) {
  return safeInternalReturn(value)??"/projects";
}
