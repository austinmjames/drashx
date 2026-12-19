import type { MarketingItem } from "../lib/marketing-rss";

export const publicMarketing = [
  {
    id: "write-commentary-beside-scripture",
    publishedAt: "2026-12-19T06:00:00Z",
    title: "Write Bible commentary beside the text",
    description: "Read Scripture in Hebrew and Greek, write verse-by-verse commentary in your own project, and turn your work into a manuscript.",
    category: "Product",
    destination: "home",
  },
] as const satisfies readonly MarketingItem[];
