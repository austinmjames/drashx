import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata } from "@/lib/public-page-metadata";
import { InformationPageHeading } from "@/app/components/information-page-heading";
import { PUBLIC_SUPPORT_EMAIL, PUBLIC_SUPPORT_MAILTO } from "@/lib/public-support";
import { BookOpen, ChartBar, Download, SquarePen, FolderPlus, MessageSquareCheck, FileText, Pencil, ScanText, UserRound, UsersRound } from "lucide-react";
import type { Metadata } from "next";

const description =
  "Learn to browse Scripture, write commentary and articles, collaborate in a project, review replies, and prepare your manuscript.";

export const metadata: Metadata = publicMetadata("User Guide · DrashX", description, "/help/user-guide");

const sections = [
  {
    title: "Get started",
    icon: UserRound,
    steps: [
      "Choose Read without an account on the homepage, or Resources in the navigation, to read and research before signing up. Explore sample book shows the result of writing and printing a commentary. To write or collaborate, choose Get Started and create an account, or Log in if you already have one.",
      "When you create a project, choose a starting chapter if you want to begin writing right away. Search by a book or chapter (for example, Job 1), or choose a book and then a chapter. You can leave it blank to open the project overview instead. A chapter choice does not limit the rest of your project. In supported book exports, use Chapter range with the same first and last chapter to print or download a single chapter. Invite collaborators from the project’s People tab when you are ready.",
      "If you forget your password, choose Forgot password on the Log in page and follow the reset link sent to your email. If you have just registered and are waiting for confirmation, use the resend option shown on the registration return screen.",
    ],
  },
  {
    title: "Open a book",
    icon: BookOpen,
    steps: [
      "Use the single search field at the top. Choose All, Verse, Article, Commentary, Resources, or Users. Try Genesis 1:1 or a phrase from a verse. Articles and commentary are searched in the current project.",
      "In search, the Resources filter covers public reference tools, not private project writing. Try Jerusalem, map Jerusalem, or Fall of Samaria. Exact verse references remain first in All. Open Resources from the navigation to browse the tools: Books, Two passages, Compare translations, Related passages, Topics, Encyclopedia, Maps, Timeline, Strong’s concordance, and Offline reading. Encyclopedia covers people, places, objects and events. Related passages and Topics have a collection filter: the current project’s religion is the default, then your own preference, then all collections. Choose another collection to broaden the results.",
      "When signed in, choose Resources, then Private notebooks when available, for your own research. Make notebooks to sort your notes; a note without one is in My notes. Each note has a title, text, and its own passages and source. Deleting a notebook moves its notes to My notes. Find or reopen notes, edit or download a text copy. Unlike project discussion, private notebooks are only accessible to your account and never included in project exports or public shares.",
      "The Scripture library includes the Hebrew Bible, New Testament, Book of Mormon and Quran. Books groups them by religious tradition and collection. Choose Sections (Works by section on larger screens) for reference works organized by section rather than chapter and verse.",
      "Outside the reader, open Resources from the navigation, then choose Books. The Books page and other research tools have a Back to Resources action. The book browser starts with the active project’s preferred religion, or your profile’s religion when the project has no preference. Use Back through the collections to reach All religions and see the other paths. In the reader, select the current book and chapter together to browse. Each path opens the same shared book and keeps your project active. You do not need an account to read.",
    ],
  },
  {
    title: "Read and study Scripture",
    icon: ScanText,
    steps: [
      "Read original text alongside an available English edition: Hebrew, Greek, Arabic, or the English original of the Book of Mormon. Shared Bible passages use the same verse links even when tradition-specific labels differ (for example, Bereishit or Genesis). The Quran and Book of Mormon are Scripture collections, not reference-only resources.",
      "On a tablet or computer, choose View in the editor to work in two or three panes, with notes, a map, a timeline or a second passage in the middle. Scroll to keep reading. The current book and chapter (or surah) stay at the top of the reading pane until the next chapter reaches it. Select the combined book and chapter heading to choose a chapter. Use Back to browse books, collections, and then all religions. The global search field remains available for new searches.",
      "Open Reader options on the right of the sticky book and chapter header. Choose languages, available editions, text sizes and layout. Hebrew-specific controls appear for the Hebrew original. Compare available English editions without replacing saved project edits. Some texts have fewer editions or word-study features.",
      "Where original-language study data is available, tap a word to see transliteration, grammar and definitions. Open References for indexed matches, switch between Original and Translation when offered, or choose a verse without leaving your project. Reference snippets use the public translation. Open Strong’s concordance from Resources to search by H/G number, English definition, transliteration or Hebrew/Greek spelling (such as H7225, beginning, reshit or רֵאשִׁית). Choose a matching lexical entry to see its indexed Scripture occurrences. Not every word form is mapped.",
    ],
  },
  {
    title: "Create a project",
    icon: FolderPlus,
    steps: [
      "Sign in on a phone, tablet, or computer. Use Create project if you have none, or the create-new-project option in the project menu. Enter a name and create the project. No book selection is required. If you have not created or joined a project, tap the locked Editor or Articles shortcut and choose Create project in the explanation. Nothing is created until you submit the project form.",
      "Your active project appears at the top of the desktop sidebar or as a project icon immediately to the right of search on smaller screens. Select the icon to see project names, switch projects, or manage them. The project menu separates Current project, Switch project and Manage. Review counts appear beside projects when relevant. Check the active project before editing; your work stays in that project. Use Editor to return to writing.",
    ],
  },
  {
    title: "View project details",
    icon: ChartBar,
    steps: [
      "Open the project menu and choose the … next to a project to view its details. Under Manage, choose Project manager to see the full project list or Create new project to start another.",
      "Under project Settings, owners can set Bible verse numbering to Hebrew Bible or Standard English Bible numbering where applicable. Reader labels, search and chapter selection use that choice; saved links and notes still point to the same verses.",
      "Details contains the project icon, name, About, start date, member count and progress. Use the pencil to edit a field when permitted. Choose Canon for book order or Progress for the most-covered books. Use View public page to preview the public-facing project page; a private project stays private until you choose to publish details.",
    ],
  },
  {
    title: "Edit the English translation",
    icon: Pencil,
    steps: [
      "Translation editing is available for supported Bible editions in a project with editing permission. On desktop, select the pencil beside the English text; on a touch screen, long-press it and select Edit. Change the wording, add a footnote if needed, and choose Save translation. The Quran reference translation is read-only, and Book of Mormon translation editing is not yet available. You can write commentary on those Scriptures.",
      "Before saving a translation edit, the project owner can choose an eligible Base translation in Reader options or Project Settings. The first saved edit locks the base edition; the Reader options base selector then disappears. Comparing other editions does not change the project base. When prompted, name your edited translation; its name and text remain separate from the original edition. Opening or canceling the editor does not lock anything. Rename available edited translations in Project Settings; Reset to base English restores the original wording without unlocking the base.",
      "Reader options → Project coverage shows optional lines beside verse numbers for saved commentary and translation edits. Gaps mean untouched verses. Choose colors or turn either line off.",
    ],
  },
  {
    title: "Write and discuss commentary",
    icon: SquarePen,
    steps: [
      "Tap or click a verse to open commentary on the right, or in a slide-over on a phone. Choose Add commentary beside the verse heading, or a + between notes to insert one at that spot. Use the … menu to edit a card. Move it within its verse with the up and down arrows, or with Move up and Move down in the … menu. Long notes start with a short preview; choose View more to read the full note and its footnotes.",
      "After you move a note, the order is saved for the project. Collaborators with that verse open see the new order when their connection receives the update.",
      "Use Expand commentary editor for more writing room. Formatting and footnotes stay at the top, and spelling suggestions follow your browser or keyboard settings. In the editor options you can pick a style or set an ending verse. Callouts need a title.",
      "Use Insert article reference while writing commentary or an article to find another article in the project and link to it without copying its text.",
      "Commentary is manuscript text and may appear in selected book exports. Saving it does not publish it online. Use Reply below a note for project discussion, or reply to a specific person in the thread. Discussion is visible to project members and never included in book exports or public shares. Resolved replies stay read-only until an authorized user confirms reopening them. Resolved threads are excluded from active review where applicable. Editors and Consultants manage their own eligible posts; authors and Admins can resolve discussions where permitted.",
    ],
  },
  {
    title: "Write articles",
    icon: FileText,
    steps: [
      "Open Articles from the desktop sidebar or the bottom navigation on a phone to manage your project’s articles. From the reader, open the chapter’s Articles panel to work in Project, Book, Chapter, or Parshah sections where applicable.",
      "Word manuscript import is a Pro tool. When available to your account, it lets you preview .docx content before importing it as articles. Pro is coming soon; you can write and manage articles without it.",
      "Editors can add articles and use the … button to edit, reorder or delete them. Articles have required titles and a full-page editor for headings, lists, and other formatting. Select a passage to attach it to a discussion note. Notes and replies are visible to project members and never appear in the PDF, Word or EPUB book export. Select Hide title to leave the title out of the PDF without removing it from the project.",
    ],
  },
  {
    title: "Review notifications",
    icon: MessageSquareCheck,
    steps: [
      "Open Review from the desktop sidebar, or Notifications (the bell) in the bottom navigation on a phone. The Project tab shows replies and mentions for your current project; turn off Current project only to see all projects. The Social tab shows project updates and comments, plus public status updates from people you follow.",
      "Turn on Needs attention to see only replies that are not resolved yet.",
      "Select an item to go to it. Reply or resolve it when you have permission, then return to Notifications. Open Filter to narrow the list by person, project or type where available; in Project, choose Needs attention or Unread only. Social has an Unread only switch.",
    ],
  },
  {
    title: "Export a PDF",
    icon: Download,
    steps: [
      "Open a project’s Details and choose Export (or Preview & export after writing commentary). Choose the books or chapters, what to include, and the trim size. Then choose Build preview to check the page count. A computer or tablet can show the embedded PDF. On a phone, if Open PDF is available, use it to view the current preview in a new tab; otherwise use Download.",
      "For a bilingual printed book, choose Both under Scripture text, then Study edition under Language placement. The English translation appears on the left, original Hebrew or Greek on the right, and commentary flows across the spread. Chapter numbers are prominent and verses run together with superscript numbers; lettered verse footnotes are separate. PDFs inherit the project’s verse numbering and book names from its religion unless you pick different options for that export. If project religion is not set, book names follow your reader preference. Article placement puts articles inline or on separate pages before each section. A section heading still appears when an individual article title is hidden.",
      "Choose Download Word under Other formats for an editable .docx copy of the selected manuscript. Editable Word export stays free. The planned Free/Pro printed PDF differences are described on Pricing; new limits and billing are not active today. If the preview falls outside the hardcover page limits, you can still download a standard PDF with the same settings. An eligible preview offers a KDP hardcover PDF instead. If you change settings, build a new preview before opening or downloading the updated file.",
    ],
  },
  {
    title: "Manage your account and profile",
    icon: UserRound,
    steps: [
      "Open Settings from the bottom of the desktop sidebar. On a phone, tap Profile in the bottom navigation, then Settings or Account. Choose Account to see your sign-in email. Choose Security to change your password; you’ll need your current password.",
      "Open Profile from the desktop sidebar. On a phone, tap Profile, then View profile. Edit your avatar, name, status and bio, then use Save changes. Under Privacy, choose Private, Unlisted (viewable by link), or Public and choose which available profile details to show. Your Name is the same on your profile, in projects and beside your comments. Your username is your profile’s address. Sign-in details stay private. Open Manage credits to create publication credits and choose which credit to use on projects where that option is available.",
    ],
  },
  {
    title: "Invite a collaborator",
    icon: UsersRound,
    steps: [
      "As the project owner, open the project, choose People, then expand Invite collaborators and enter their email address. Editor is the default. Pick Consultant for replies only, Viewer for read-only access, Admin for editing and moderation, or Custom to choose individual permissions.",
      "Choose Create link, then Copy link beside the pending invitation. Send the copied email-bound link yourself. Your collaborator accepts by signing in with the address you entered. Revoke the link if you no longer want to share it. To change someone’s access after they join, expand Manage access beside them under People.",
    ],
  },
] as const;

export default function UserGuidePage() {
  return (
    <main className={pageFrame()}>
      <InformationPageHeading title="User Guide" back={{ href: "/", label: "Back to DrashX" }}>
        <p className="max-w-prose text-sm leading-relaxed text-fg-secondary-elevated">
          Study Scripture, turn your research into commentary and articles, work with collaborators, and prepare a manuscript for export.
        </p>
      </InformationPageHeading>
      {sections.map(({ title, steps, icon: Icon }) => (
        <section key={title} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border-strong bg-surface p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-xl leading-snug font-semibold"><Icon aria-hidden="true" className="size-5 shrink-0" /> <span className="min-w-0 wrap-anywhere">{title}</span></h2>
          <ol className="flex min-w-0 max-w-prose list-decimal flex-col gap-2 ps-6 wrap-anywhere leading-relaxed">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
      <section className="grid min-w-0 gap-2 rounded-2xl border border-border-strong bg-surface p-4 sm:p-5">
        <h2 className="text-xl font-semibold">Need help?</h2>
        <p className="min-w-0">Email <a href={PUBLIC_SUPPORT_MAILTO} className="inline-flex min-h-11 min-w-0 max-w-full items-center underline underline-offset-4"><span className="min-w-0 wrap-anywhere">{PUBLIC_SUPPORT_EMAIL}</span></a> for questions or feedback.</p>
      </section>
    </main>
  );
}
