// Public pages for each audience (#241). Every claim here must describe something that already works.
export const AUDIENCES = ["authors", "translators", "readers"] as const;
export type Audience = typeof AUDIENCES[number];
export type AudiencePage = {
  label: string; title: string; metaTitle: string; description: string; proofTitle: string;
  /** The verse shown as proof, from the committed public text. */
  verse: { book: string; chapter: number; verse: number };
  steps: { title: string; body: string }[];
};
export const audiencePath = (audience: Audience) => `/for/${audience}`;
export const audiencePages: Record<Audience, AudiencePage> = {
  authors: {
    label: "For biblical authors", title: "Write the commentary, then print the book.", metaTitle: "Write a Bible commentary | DrashX for authors",
    description: "Keep every note beside its verse, add chapter articles and footnotes, and export the finished manuscript as a print-ready PDF.",
    proofTitle: "A note stays with its verse", verse: { book: "genesis", chapter: 1, verse: 3 },
    steps: [
      { title: "Choose a verse", body: "Open any chapter in Hebrew or Greek with English, and add a note to the verse you are reading." },
      { title: "Shape the chapter", body: "Add footnotes, callouts and chapter articles. Invite collaborators to edit or only to read." },
      { title: "Export the book", body: "Pick the passages, page size and margins, preview the pages, and download the PDF." },
    ],
  },
  translators: {
    label: "For Bible translators", title: "Keep the source text beside your translation.", metaTitle: "Translate the Bible verse by verse | DrashX for translators",
    description: "Work from the Hebrew or Greek with a public English edition alongside. Your wording is saved in your project and never changes the source.",
    proofTitle: "Source, reference and your wording", verse: { book: "genesis", chapter: 1, verse: 1 },
    steps: [
      { title: "Read the source", body: "Select a Hebrew or Greek word to see its dictionary form, grammar and a short gloss." },
      { title: "Edit the English", body: "Change a verse in place. The original text and the public edition stay as they are." },
      { title: "Explain your choices", body: "Add a note to the verse so readers can see why you chose the wording." },
    ],
  },
  readers: {
    label: "For readers", title: "Read Scripture with the original beside it.", metaTitle: "Read the Bible in Hebrew, Greek and English | DrashX",
    description: "Open the Hebrew Bible or the Greek New Testament next to an English edition. No account needed.",
    proofTitle: "Two languages, one verse", verse: { book: "john", chapter: 1, verse: 1 },
    steps: [
      { title: "Go straight to a passage", body: "Type a reference such as Gen 1:1 or Mt 5:3, or browse by collection and book." },
      { title: "Look closer", body: "Select a Hebrew or Greek word to see its dictionary form, grammar and a short gloss." },
      { title: "Make it comfortable", body: "Change the text size and theme, and switch between stacked and side-by-side on larger screens." },
    ],
  },
};
