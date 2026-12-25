// Word and EPUB have no fixed pages, so contents and index rows name the sections instead (#195, #193).
import type { PrintSection } from "./project-export-content";

export type SectionLocation = { index: number; label: string };
export function sectionLabel(section: PrintSection): string {
  return section.chapter ? `${section.title} ${section.chapter}` : section.title;
}
export function locateMarks(sections: readonly PrintSection[]): Map<string, SectionLocation[]> {
  const found = new Map<string, SectionLocation[]>();
  const add = (mark: string, index: number) => {
    const list = found.get(mark) ?? [];
    if (!list.some(item => item.index === index)) found.set(mark, [...list, { index, label: sectionLabel(sections[index]) }]);
  };
  sections.forEach((section, index) => {
    if (section.mark) add(section.mark, index);
    for (const block of section.blocks) for (const mark of block.marks ?? []) add(mark, index);
  });
  return found;
}
