import { indexableEntities, indexableResearchHubs, indexableTopics } from "@/data/indexable-research";
import links from "@/data/indexable-research-links.json";
import { entityHref } from "@/lib/research-entities";

export type ResearchLink = { href: string; name: string };
/** Topics first, then people and places. The numbers in indexable-research-links.json are positions in this list. */
export const indexableResearchPages: readonly ResearchLink[] = [
  ...indexableTopics.map(id => ({ href: `/research/topics/${id}`, name: id[0].toUpperCase() + id.slice(1) })),
  ...indexableEntities.map(({ id, name }) => ({ href: entityHref(id), name })),
];
const listed = new Set(indexableResearchPages.map(page => page.href));
export const isIndexableResearch = (href: string) => listed.has(href);
export const indexableResearchPaths = [...indexableResearchHubs, ...listed];

/** Up to three listed pages about this book ("genesis") or chapter ("genesis/12"). */
export function researchLinksFor(place: string): ResearchLink[] {
  return ((links as Record<string, number[]>)[place] ?? []).map(at => indexableResearchPages[at]);
}
