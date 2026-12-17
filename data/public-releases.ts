// Public, verified releases only. Both the changelog and RSS use these entries.
// Keep published version IDs stable; they are the public links and feed IDs.
export const publicReleases = [
  {
    version: "v0.4",
    date: "2026-12-16",
    displayDate: "December 16, 2026",
    title: "Find passages faster and prepare your manuscript for print",
    summary: "Browse books by religion, write and translate in your project, and choose how your work appears in print.",
    highlights: [
      "Find verses, articles, commentary, and public profiles from one search bar.",
      "Keep translation edits in your project and choose how to number verses.",
      "Export articles inline or on separate pages before each section.",
    ],
  },
  {
    version: "v0.3",
    date: "2026-12-15",
    displayDate: "December 15, 2026",
    title: "Read and write in one place",
    summary: "Open a passage, start writing, and keep your work alongside the text.",
    highlights: [
      "Read Scripture in Hebrew or Greek alongside an English translation.",
      "Select a verse to open commentary. On a phone, the commentary opens in a panel without taking you away from the passage.",
      "Start a project from a passage or switch projects without losing your place.",
    ],
  },
] as const;
