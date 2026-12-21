// Public, verified releases only. Both the changelog and RSS use these entries.
// Keep published version IDs stable; they are the public links and feed IDs.
// The first entry is the current public version. package.json uses the same
// number with a patch suffix, so v0.5 is 0.5.0.
export const publicReleases = [
  {
    version: "v0.5",
    date: "2026-12-17",
    displayDate: "December 17, 2026",
    publishedAt: "2026-12-17T18:00:00Z",
    title: "DrashX v0.5: Pick up where you left off",
    summary: "This week makes it easier to get back to your passage, write on a phone, and see how DrashX works before you start a project.",
    highlights: [
      "Read Hebrew and Greek beside English, start a writing project from a verse, and browse books by religion. Project translation edits, verse numbering, and article layout carry into print.",
      "On a phone, press Enter on a reference like Matthew 1 to jump to it. Closing commentary keeps your place, and scrolling stays inside the current collection.",
      "The search menu has clearer categories and icons. Reader settings put language and layout first, show Hebrew controls only when relevant, and let you compare translations without changing your project.",
      "When signed in, open DrashX to return to your last reading position.",
      "Mobile panels fill the screen and stay tappable after scrolling. Adding commentary opens the full editor, even when several notes are already on the verse.",
      "Collaborators can edit the notes and replies they wrote. Project admins confirm before editing someone else’s post, and removing a collaborator ends their project access.",
      "Press Tab to skip straight to the main content. Missing pages now point you back to Home or Browse texts.",
      "The homepage shows a five-second commentary demo. The footer has an Email support link and recognizable Discord and X icons.",
      "Subscribe to the DrashX Changelog via RSS for one versioned roundup every Thursday.",
    ],
  },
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
