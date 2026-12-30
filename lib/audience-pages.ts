import { costQuestion, type Question } from "./guides";
// Public pages for each audience (#241). Every claim here must describe something that already works.
export const AUDIENCES = ["authors", "translators", "readers"] as const;
export type Audience = typeof AUDIENCES[number];
export type AudiencePage = {
  label: string; title: string; metaTitle: string; description: string; proofTitle: string;
  /** The verse shown as proof, from the committed public text. */
  verse: { book: string; chapter: number; verse: number };
  steps: { title: string; body: string }[];
  /** A short worked example, from first verse to finished page. */
  example: { title: string; body: string[] };
  sample: "opening" | "commentary";
  questions: Question[];
};
export const audiencePath = (audience: Audience) => `/for/${audience}`;
export const audiencePages: Record<Audience, AudiencePage> = {
  authors: {
    label: "For biblical authors", title: "Write the commentary, then print the book.", metaTitle: "Write a Bible commentary | DrashX for authors",
    description: "Keep every note beside its verse, add chapter articles and footnotes, and export the finished manuscript as a PDF you can print.",
    proofTitle: "A note stays with its verse", verse: { book: "genesis", chapter: 1, verse: 3 },
    steps: [
      { title: "Choose a verse", body: "Open any chapter in Hebrew or Greek with English, and add a note to the verse you are reading." },
      { title: "Shape the chapter", body: "Add footnotes, callouts and chapter articles. Invite collaborators to edit or only to read." },
      { title: "Export the book", body: "Pick the passages, page size and margins, preview the pages, and download the PDF." },
    ],
    example: { title: "From one verse to one chapter", body: [
      "Say you are writing on Genesis 1. You select verse 3 and write a few sentences on why the command and its result share the same Hebrew words. A footnote names the commentary that first pointed it out to you.",
      "Verse 26 needs three notes, so you add them separately and use the arrows to set their order. The argument that runs through the whole chapter goes in a chapter article, where you have room for headings and lists.",
      "A colleague you invited replies that your third note repeats the first. You merge them. The reply stays in the project and never appears in the book. When the chapter reads well from start to finish, you export only Genesis 1 and check the pages before you begin chapter 2.",
    ] },
    sample: "opening",
    questions: [
      { question: "Can I write with a coauthor?", answer: "Yes. Invite coauthors, editors or reviewers, decide who can edit, and choose how each contributor is credited in the book." },
      { question: "Which formats can I export?", answer: "A formatted PDF with your choice of page size and margins, an editable Word file, or EPUB." },
      { question: "Can I publish through Amazon KDP?", answer: "Often, but KDP decides. It accepts hardcovers of 75 to 550 pages in certain sizes and languages, and does not offer right-to-left hardcovers for Hebrew or Yiddish books. The preview shows your page count and warns you about problems it finds. You upload the file, and KDP makes the final check. A local print shop can use the same PDF." },
      { question: "Who owns what I write?", answer: "You do. A project is private to you and the people you invite unless you choose to share it." },
      costQuestion,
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
    example: { title: "One word, one decision", body: [
      "Say you are working on Genesis 1:1. The public edition reads “the heaven and the earth”. You select the Hebrew word for heaven, see that it can also mean the visible sky, and decide that “the skies and the land” suits your readers better.",
      "You change the verse and add a footnote giving the more familiar wording. Later, translation memory shows you how you handled the same phrase in an earlier verse, so you can stay consistent or change your mind on purpose.",
      "Once you save your first edit, the project keeps its starting edition, so your work always rests on the same base text. You can still open other editions beside it to compare.",
    ] },
    sample: "commentary",
    questions: [
      { question: "Which texts can I translate?", answer: "The Hebrew Bible and the Greek New Testament. The Quran and the Book of Mormon can be read and written about, but their wording can’t be edited." },
      { question: "Can I start from an existing translation?", answer: "Yes. Choose a supported edition as your starting point, then change the verses you want. Verses you don’t change keep the original wording." },
      { question: "Can a team work on one translation?", answer: "Yes. Invite people as editors or readers, discuss a verse in replies, and mark the discussion resolved when you agree." },
      { question: "Can I take my translation elsewhere?", answer: "Yes. Export it as USFM or USX for other Bible translation tools, or as a formatted PDF, Word file or EPUB." },
      costQuestion,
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
    example: { title: "Ten minutes with John 1", body: [
      "Say you open John 1. The Greek sits beside the English, so you can see that the word translated “Word” is logos. Select it, and you get the dictionary form, the grammar and a short definition.",
      "Open its references to see where else logos is used, then follow a related passage back to Genesis 1 and compare the two openings side by side.",
      "If a thought is worth keeping, create a free account and write it next to the verse. Enough of those notes, and you have the start of a book like the one below.",
    ] },
    sample: "opening",
    questions: [
      { question: "Do I need an account to read?", answer: "No. Reading, search and the research tools are open to everyone. You need a free account to write or to join a project." },
      { question: "Which texts are in the library?", answer: "The Hebrew Bible, the Greek New Testament, the Quran, the Book of Mormon and the Didache, each with an English edition." },
      { question: "Can I read without a connection?", answer: "Yes. Save available texts to your device from the offline library in Resources." },
      { question: "Can I compare translations?", answer: "Yes. Where more than one edition is available, open Reader options to choose or compare them." },
      costQuestion,
    ],
  },
};
