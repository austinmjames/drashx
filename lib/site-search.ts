export const searchTypes = ["all", "verse", "article", "commentary", "tag", "resource", "users"] as const;
export type SearchType = typeof searchTypes[number];
export type SearchHit = {
  kind: Exclude<SearchType, "all" | "tag">;
  title: string;
  href: string;
  detail?: string;
  /** The tag a tag search matched. */
  tag?: string;
  book?: string;
  chapter?: number;
  verse?: number;
  displayReference?: string;
  exactResource?: boolean;
};
export const searchTypeLabels: Record<SearchType, string> = {
  all:"All", verse:"Verse", article:"Article", commentary:"Commentary", tag:"Tag", resource:"Resources", users:"Users",
};
/** A leading @ in the broad search is a shortcut to the public people directory. */
export function resolveSearchQuery(raw: string, selected: SearchType) {
  const query = raw.trim();
  const peopleShortcut = (selected === "all" || selected === "users") && query.startsWith("@");
  return peopleShortcut
    ? { query: query.replace(/^@+/, "").trimStart(), type: "users" as const, peopleShortcut }
    : { query, type: selected, peopleShortcut };
}

export function rankSearch(hits: readonly SearchHit[], type: SearchType, reserveResource = false): SearchHit[] {
  const seen = new Set<string>();
  const ranked = searchTypes.slice(1).flatMap(kind => type === "all" || type === kind || type === "tag" && (kind === "article" || kind === "commentary")
    ? hits.filter(hit => {
      if (hit.kind !== kind || !hit.href.startsWith("/") || hit.href.startsWith("//") || hit.href.includes("\\") || seen.has(hit.href)) return false;
      seen.add(hit.href);
      return true;
    }) : []);
  // A tag gathers related entries, so it lists more of them.
  const limited=ranked.slice(0,type==="tag"?20:4);
  if(type==="all"&&reserveResource&&!limited.some(hit=>hit.kind==="resource")){
    const resource=ranked.find(hit=>hit.kind==="resource"&&hit.exactResource);
    if(resource)return [...limited.slice(0,3),resource];
  }
  return limited;
}
