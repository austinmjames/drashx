import { grandchildrenGuide, sermonGuide, wordStudyGuide } from "./guide-articles";
import { waveOneGuides } from "./guide-wave-one";
import { jeremiahGuide } from "./guide-jeremiah";
import { findCatalogBook } from "./scripture";

// Public writing guides (#825). Each is written for one reader and keeps to that reader's own texts.
// Every claim must describe something that already works. People in the openings are imagined, never quoted as customers.
export type Question = { question: string; answer: string; link?: { href: string; label: string } };
/** A paragraph, or a list, sample or table in the running text. */
export type GuideInline = { text: string; href?: string; bold?: boolean; italic?: boolean };
export type GuideBlock = { rich: GuideInline[] } | { richList: GuideInline[][] } |
  { richTable: { head: GuideInline[][]; rows: GuideInline[][][] } } |
  { subheading: { level: 3 | 4; title: string } } | string | { list: string[] } | { quote: string[] } | { table: { head: string[]; rows: string[][] } };
export type Guide = {
  slug: string; label: string; title: string; metaTitle: string; description: string; published: string;
  /** One line under the title, saying who the guide is for. */
  deck?: string;
  opening: GuideBlock[];
  sections: { title: string; body: GuideBlock[]; steps?: string[] }[];
  /** A verse from the public library with a note written for this guide. Guides with examples in their text have none. */
  example?: { book: string; chapter: number; verse: number; noteTitle: string; note: string };
  /** Pages of the public Job sample book. */
  sample?: "opening" | "commentary";
  questions: Question[];
  resources?: { href: string; label: string }[];
  start?: { book: string; chapter: number; label: string };
};
/** Must say the same as the Pricing page: what is true today, what stays free, and what the later plans will change. */
export const costQuestion: Question = { question: "What does it cost?", answer: "DrashX is free to use today, and there is no billing. Reading, research, writing your own commentary, access to your saved work and editable Word export will stay free. When the optional Pro plan launches, the Free plan will include articles of up to 50,000 characters and two formatted book PDFs a month in one standard size, with a Created with DrashX credit page. Longer articles, translation editing, larger teams and PDFs without the credit page are planned for Pro.", link: { href: "/pricing", label: "See pricing" } };

export const guides: readonly Guide[] = [
  {
    slug: "write-a-verse-by-verse-commentary", label: "Commentary", published: "2026-12-30",
    title: "How to write a verse-by-verse commentary",
    metaTitle: "How to write a verse-by-verse commentary | DrashX",
    description: "Pick a short passage, write one honest note per verse, and grow it into a commentary you can print. A practical guide with a worked example.",
    opening: [
      "Imagine a teacher named Daniel who has taught the same psalm every spring for eleven years. His best thoughts are on the backs of handouts. Each year he finds some of them, and loses others.",
      "A commentary is a way to stop losing them. You don't need a whole book of the Bible or a theology degree to begin. You need one short passage and a habit of writing next to it.",
    ],
    sections: [
      { title: "Choose a passage you can finish", body: ["Start with something you can read aloud in two minutes: one psalm, one parable, one chapter. A finished commentary on six verses teaches you more than an abandoned one on Genesis.", "Read the passage several times before you write. Mark where you slow down. Those are the verses that need a note."] },
      { title: "Give each note one job", body: ["A crowded note is hard to read and harder to edit. Decide what each one is for:"], steps: ["Explain: what does this word or custom mean?", "Connect: where else does this idea or phrase appear?", "Ask: what is puzzling here, and what are the honest options?", "Apply: what would it look like to take this verse seriously?"] },
      { title: "Say where an idea came from", body: ["If a thought came from a teacher, a book or another commentary, name it in a footnote while you still remember. It is much harder to do a year later. Quote briefly, and check permission before you print long passages from a modern book."] },
      { title: "Put it together in DrashX", body: ["Every note stays attached to its verse, so nothing has to be copied into place at the end."], steps: ["Create a project and choose your starting chapter.", "Select a verse and write your note. Add a footnote for a source.", "Write a chapter article for the longer story that doesn’t belong to a single verse.", "Invite someone you trust to read it and reply. Replies never appear in the book.", "Open Export, choose your chapters and page size, and build a preview."] },
    ],
    example: { book: "psalms", chapter: 1, verse: 3, noteTitle: "Planted, not wild", note: "The tree doesn’t grow by the water by chance. Someone planted it there. The psalm may be asking where we have chosen to put down roots, before it asks what fruit we bear." },
    sample: "opening",
    questions: [
      { question: "How long should a note be?", answer: "Two to five sentences is plenty for most verses. If a note keeps growing, turn it into a chapter article." },
      { question: "Do I need to know Hebrew or Greek?", answer: "No. Where study data is available, you can select a word in the original to see its dictionary form, grammar and a short definition." },
      { question: "Is my writing public?", answer: "No. A project is private to you and the people you invite unless you choose to share it." },
      costQuestion,
    ],
    start: { book: "psalms", chapter: 1, label: "Start with Psalm 1" },
  },
  {
    slug: "turn-study-notes-into-a-printed-book", label: "Printing", published: "2026-12-30",
    title: "How to turn your study notes into a printed book",
    metaTitle: "Turn your Bible study notes into a printed book | DrashX",
    description: "Gather years of Scripture notes, place each one beside its verse, and prepare a PDF you can print. What to keep, what to cut, and how to choose a page size.",
    opening: [
      "Imagine Ruth, clearing a shelf and finding nine notebooks. Sermon notes, questions from a small group, a page written the week her father died. Her daughter asks if she can have them. Ruth would rather give her a book.",
      "Most people already have enough material. The work is gathering it, choosing, and putting each thought beside the verse that started it.",
    ],
    sections: [
      { title: "Gather before you edit", body: ["Go through one notebook at a time. For every note worth keeping, write down the passage it belongs to. Don’t fix the writing yet. If you can’t name a passage, it may belong in an introduction or an article."] },
      { title: "Choose what the book is about", body: ["Nine notebooks are not one book. Look for the passage or theme you return to most, and let that be the first one. A small, complete book is more likely to be read, and you can always make another."] },
      { title: "Move your notes beside the verses", body: ["In DrashX you write each note on the verse it belongs to. When you export, the Scripture, your notes and your footnotes are laid out together."], steps: ["Create a project and open the first passage.", "Add each note to its verse, tidying the wording as you go.", "Write an introduction. Say who the book is for and why you wrote it.", "Use the arrows to put several notes on one verse in the order you want."] },
      { title: "Prepare the pages", body: ["Do this part on a computer or tablet, where you can see the preview."], steps: ["Choose the books or chapters to include.", "Pick a page size and margins. 7 × 10 inches gives Scripture and notes room to breathe; 6 × 9 is easier to hold.", "Build a preview and read every page, not only the first few.", "Download the PDF, or a Word file if you want to keep editing elsewhere."] },
      { title: "Print one copy first", body: ["Order a single copy or print it at home before you order more. You will see things on paper that you missed on screen. A local print shop can work from the PDF at any length. Amazon KDP accepts hardcovers of 75 to 550 pages in certain sizes and languages, and checks every file itself before it prints."] },
    ],
    example: { book: "genesis", chapter: 28, verse: 16, noteTitle: "I did not know", note: "I wrote this in a hospital waiting room. Jacob only recognises the place after he has slept on the ground there. Some places become holy to us afterwards." },
    sample: "commentary",
    questions: [
      { question: "Can I print a book for my family only?", answer: "Yes. Download the PDF and print it at home or take it to a print shop. Nothing has to be published or sold." },
      { question: "Can I include maps and timelines?", answer: "Yes. Maps and timelines saved to your project can be added at the back of the book." },
      { question: "Can someone help me edit?", answer: "Yes. Invite people to your project and choose who can edit and who can only read." },
      costQuestion,
    ],
    start: { book: "genesis", chapter: 28, label: "Start your book" },
  },
  {
    slug: "lectio-divina-family-book", label: "Catholic", published: "2026-12-30",
    title: "Turn your lectio divina notes into a family book",
    metaTitle: "Lectio divina notes into a family book | DrashX for Catholics",
    description: "Keep what you hear in lectio divina beside the Gospel passage, one step at a time, and print it as a book for your family. With a worked example from Luke.",
    opening: [
      "Imagine a grandmother who prays with the Sunday Gospel at the kitchen table every Saturday night. She reads it slowly, twice, and writes a line or two in the margin. She has done it through three moves, two weddings and one long winter.",
      "One day her grandchildren will want to know what she heard. A family book is a way to tell them.",
    ],
    sections: [
      { title: "Keep the four steps, lightly", body: ["Lectio divina is prayer first. Write only after you have prayed, and keep it short. The four traditional steps make natural headings:"], steps: ["Lectio (read): which word or phrase stayed with you?", "Meditatio (reflect): what might it be saying to you today?", "Oratio (pray): what do you want to say to God in return?", "Contemplatio (rest): often there is nothing to write here, and that is fine."] },
      { title: "Follow the Church’s year", body: ["Work with the Sunday Gospels for one season instead of trying to cover a whole Gospel. Advent makes a small, complete first book: four Sundays, four passages, and one page for each person who joins in."] },
      { title: "Invite the family", body: ["Different people hear different things in the same verse. Invite a son, a godmother or a parish friend to add a note of their own, and choose how each person is credited in the finished book."] },
      { title: "Make the book in DrashX", body: ["Your notes stay beside the passage they came from."], steps: ["Create a project, such as “Our Advent”, and open the first Gospel passage.", "Add a note to the verse that stayed with you. Use the step as its title.", "Write a short article for each Sunday: where you were, who was at the table.", "On a computer or tablet, export the chapters you used and print a copy for each household."] },
    ],
    example: { book: "luke", chapter: 1, verse: 38, noteTitle: "Lectio: “Let it be done to me”", note: "What stayed with me was how short her answer is. I usually give God conditions. Tonight I only want to say these few words and mean them." },
    sample: "opening",
    questions: [
      { question: "Which Bible text does DrashX use?", answer: "The New Testament is the World English Bible beside the Greek, and the Old Testament is the 1917 Jewish Publication Society translation beside the Hebrew. These are public-domain texts, not the translations read at Mass." },
      { question: "Are the deuterocanonical books included?", answer: "Not yet. Books such as Tobit, Sirach and Wisdom are not in the library today, so a passage from them can’t have verse notes yet." },
      { question: "Can we keep it private?", answer: "Yes. Only the people you invite can see the project unless you choose to share it." },
      costQuestion,
    ],
    start: { book: "luke", chapter: 1, label: "Start with Luke 1" },
  },
  {
    slug: "come-follow-me-family-study-book", label: "Latter-day Saint", published: "2026-12-30",
    title: "Turn your Come, Follow Me notes into a family study book",
    metaTitle: "Come, Follow Me notes into a family study book | DrashX",
    description: "Save what your family learns each week beside the verse that taught it, then print a year of study as a book. With a worked example from Alma 32.",
    opening: [
      "Imagine a family of five on a Sunday evening. The seven-year-old asks how a seed knows which way is up. Nobody planned to spend twenty minutes on that, but they do, and it is the best part of the week. By Thursday no one remembers exactly what was said.",
      "Write that down, beside the verse. After a year you will have a record of how your family learned together.",
    ],
    sections: [
      { title: "Save one thing each week", body: ["A whole lesson is too much to write up. Choose one verse your family talked about and keep one of these:"], steps: ["A question someone asked, in their own words.", "A connection to something that happened that week.", "A testimony or experience a parent or grandparent shared.", "Something you decided to try, and how it went."] },
      { title: "Let everyone have a page", body: ["Put the name of the person who said it in the title of the note. Children love finding their own words in a real book. Grandparents who live far away can be invited to the project and add notes themselves."] },
      { title: "Give each month a short introduction", body: ["Once a month, write a few lines about what was going on: a new baby, a move, a mission call. In ten years those lines will matter as much as the study notes."] },
      { title: "Make the book in DrashX", body: ["Read the Book of Mormon in the 1920 edition and keep your notes beside each verse."], steps: ["Create a project with your family’s name and open this week’s chapter.", "Select the verse you talked about and add a note.", "Write articles for the monthly introductions.", "At the end of the year, export the chapters you used on a computer or tablet and print copies."] },
    ],
    example: { book: "alma", chapter: 32, verse: 28, noteTitle: "Sam’s question: how does a seed know?", note: "We decided it doesn’t have to know. It only has to be planted and not thrown away. Sam put a bean in a jar on the windowsill, and we are going to read this verse again when it comes up." },
    sample: "commentary",
    questions: [
      { question: "Which scriptures can I add notes to?", answer: "The Book of Mormon (1920 edition), the Old Testament and the New Testament. The Doctrine and Covenants and the Pearl of Great Price are not in the library yet." },
      { question: "Is the King James Version available?", answer: "Not yet. The Bible texts are the 1917 Jewish Publication Society translation and the World English Bible, beside the Hebrew and Greek." },
      { question: "Is DrashX part of the Church?", answer: "No. DrashX is independent. It is not affiliated with or endorsed by The Church of Jesus Christ of Latter-day Saints, and it doesn’t include the Come, Follow Me manual." },
      costQuestion,
    ],
    start: { book: "alma", chapter: 32, label: "Start with Alma 32" },
  },
  {
    slug: "make-your-own-hebrew-english-sefer", label: "Jewish", published: "2026-12-30",
    title: "Make your own Hebrew and English sefer",
    metaTitle: "Make your own Hebrew-English sefer with commentary | DrashX",
    description: "Write your divrei Torah beside the pasuk, with Hebrew and English on facing pages and your commentary below, and print it as a sefer for your family or shul.",
    opening: [
      "Imagine Miriam, whose father gave a dvar Torah at the Shabbos table every week for thirty years. Some are typed. Most are on envelopes. For his seventieth birthday, his children want to give him the sefer he never thought he wrote.",
      "You know what a good one looks like: Hebrew and English facing each other, and commentary underneath, tied to the pasuk. You can make that with your own words in it.",
    ],
    sections: [
      { title: "Start with one parashah", body: ["Choose a parashah with a story behind it: a bar or bat mitzvah, a wedding week, a yahrzeit. One parashah with ten good comments is already a gift. The rest of the Chumash can wait."] },
      { title: "Tie every comment to its words", body: ["Much of Jewish commentary begins with a dibbur hamatchil, the few words being explained. Do the same: open each comment with the Hebrew phrase, then say what is bothering you about it. The question is often the best part."] },
      { title: "Bring in the mefarshim carefully", body: ["Write what Rashi or Ramban says in your own words, and give the source in a footnote so a reader can look it up. Then add your own thought and make it clear which part is yours. Check permission before you print long quotations from a modern translation."] },
      { title: "Make the sefer in DrashX", body: ["The Hebrew has full nikud and te’amim, with the 1917 Jewish Publication Society translation beside it."], steps: ["Create a project and open the first perek of your parashah.", "Select a pasuk and add your comment. Hebrew and English can sit in the same sentence.", "Write an article for the parashah: the dvar Torah itself, or the story behind it.", "Invite family to add theirs, and choose how each person is credited.", "On a computer or tablet, export with the Study edition layout and read through the preview before you print."] },
    ],
    example: { book: "genesis", chapter: 12, verse: 1, noteTitle: "Lech lecha: go to yourself", note: "The extra word lecha can be read “for yourself” or “to yourself”. Abba used to say that Avram had to leave three homes to find the one he was meant to build. He said it the week each of us moved out." },
    sample: "commentary",
    questions: [
      { question: "How are the pages laid out?", answer: "In the Study edition layout the English is on the left page and the Hebrew on the right, with your commentary running below both." },
      { question: "Where can I print it?", answer: "At home, or at a local print shop that works from a PDF. Amazon KDP does not offer right-to-left hardcovers for Hebrew or Yiddish books, so check its current rules before you plan on it." },
      { question: "Can I hide the nikud or te’amim?", answer: "Yes. In the reader you can turn vowels and cantillation marks on or off separately." },
      { question: "Can I use Hebrew names for the books?", answer: "Yes. A project set to Judaism uses names such as Bereishit and Shemot, and can use Hebrew Bible verse numbering." },
      { question: "Can I change the English translation?", answer: "Yes. You can edit the wording verse by verse in your project. The original edition stays as it is." },
      costQuestion,
    ],
    start: { book: "genesis", chapter: 12, label: "Start with Lech Lecha" },
  },
  sermonGuide, wordStudyGuide, grandchildrenGuide, ...waveOneGuides, jeremiahGuide,
];
export const guidePath = (slug: string) => `/guides/${slug}`;
export const findGuide = (slug: string) => guides.find(guide => guide.slug === slug);
/** The text each guide quotes is always the library's own. */
export const guideEdition = (book: string) => { const work = findCatalogBook(book)?.work; return work === "tanakh" ? "JPS 1917" : work === "nt" ? "World English Bible" : "1920 edition"; };
