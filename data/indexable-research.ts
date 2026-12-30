// The research pages search engines may list (#826). Everything else under /research stays out of the index.
// After changing this list run: npx tsx scripts/verify-indexable-research.ts --write
export const indexableTopics = ["courage", "faith", "forgiveness", "gratitude", "grief", "healing", "hope", "humility", "love", "patience", "peace", "prayer", "wisdom"] as const;
export const indexableEntities = [
  { id: "person:75f2e7b4f85edfc21dadac37", name: "Abraham" },
  { id: "person:e99e8e54d934c0bd866ca8eb", name: "Joseph" },
  { id: "person:9ad8afef0393740103af1347", name: "Moses" },
  { id: "person:5c6d5aecd00b1d8225aaf3d0", name: "David" },
  { id: "place:e8580642996e05d0e06de50b", name: "Jerusalem" },
  { id: "place:8298be9ccfcea555fbc263f3", name: "Babylon" },
  { id: "place:678f5f5ecca612075e8731e2", name: "Bethlehem" },
  { id: "place:01bc36ab4f72a6dbf6c85966", name: "Sinai" },
] as const;
export const indexableResearchHubs = ["/research/resources", "/research/topics", "/research/maps", "/research/timeline"] as const;
