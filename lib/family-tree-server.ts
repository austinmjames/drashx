import "server-only";
import links from "@/data/research/family-links.json";
import additions from "@/data/research/family-tree-additions.json";
import { buildFamilyTree, type FamilyAdditions, type FamilyLinksFile, type FamilyTree } from "@/lib/family-tree";
import { researchCatalog } from "@/lib/research-entity-catalog";
import { findCatalogBook } from "@/lib/scripture";

let cached: FamilyTree | null = null;
export function familyTree() {
  const works = new Map<string, string | undefined>();
  return cached ??= buildFamilyTree(researchCatalog().entities, links as unknown as FamilyLinksFile, additions as unknown as FamilyAdditions, book => {
    if (!works.has(book)) works.set(book, findCatalogBook(book)?.work);
    return works.get(book);
  });
}
