/** How maps and timelines print. Kept apart from the drawing code so the export page stays small. */
export const RESEARCH_MAP_SIZES=["half","page","sideways"] as const;
export type ResearchMapSize=(typeof RESEARCH_MAP_SIZES)[number];
export type ResearchTimelineDetail="titles"|"full";
