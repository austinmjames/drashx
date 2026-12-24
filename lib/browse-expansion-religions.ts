// Virtual browse hierarchy only. Collection slugs, catalog IDs, and account
// religion values remain unchanged.
export const expansionBrowseReligions = [
  {id:"islam", label:"Islam", collections:["quran"]},
  {id:"latter-day-saint", label:"Latter Day Saints", collections:["book-of-mormon","doctrine-and-covenants","pearl-of-great-price"]},
] as const;

export function expansionReligionForCollection(slug: string) {
  return expansionBrowseReligions.find(religion => (religion.collections as readonly string[]).includes(slug));
}
