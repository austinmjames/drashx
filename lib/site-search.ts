export const searchTypes = ["all", "verse", "article", "commentary", "users"] as const;
export type SearchType = typeof searchTypes[number];
export type SearchHit = {
  kind: Exclude<SearchType, "all">;
  title: string;
  href: string;
  detail?: string;
  book?: string;
  chapter?: number;
  verse?: number;
  displayReference?: string;
};
export const searchTypeLabels: Record<SearchType, string> = {
  all:"All", verse:"Verse", article:"Article", commentary:"Commentary", users:"Users",
};
/** A leading @ in the broad search is a shortcut to the public people directory. */
export function resolveSearchQuery(raw: string, selected: SearchType) {
  const query = raw.trim();
  const peopleShortcut = (selected === "all" || selected === "users") && query.startsWith("@");
  return peopleShortcut
    ? { query: query.replace(/^@+/, "").trimStart(), type: "users" as const, peopleShortcut }
    : { query, type: selected, peopleShortcut };
}

export function rankSearch(hits: readonly SearchHit[], type: SearchType): SearchHit[] {
  const seen = new Set<string>();
  return searchTypes.slice(1).flatMap(kind => type === "all" || type === kind
    ? hits.filter(hit => {
      if (hit.kind !== kind || !hit.href.startsWith("/") || hit.href.startsWith("//") || hit.href.includes("\\") || seen.has(hit.href)) return false;
      seen.add(hit.href);
      return true;
    }) : []).slice(0,4);
}
