import { InformationPageHeading } from "@/app/components/information-page-heading";
import { PUBLIC_SUPPORT_EMAIL, PUBLIC_SUPPORT_MAILTO } from "@/lib/public-support";
import { BookOpen, BookOpenText, ChartBar, FileDown, FilePenLine, FolderPlus, MessageSquareCheck, NotebookText, Pencil, ScanText, UserRound, UsersRound } from "lucide-react";
import type { Metadata } from "next";

const description =
  "Learn to study Scripture, write commentary and articles, collaborate in a project, review replies, and export your manuscript.";

export const metadata: Metadata = {
  title: "User Guide · DrashX",
  description,
};

const sections = [
  {
    title: "Open a book",
    icon: BookOpen,
    steps: [
      "Use the single search field at the top. Choose All, Verse, Article, Commentary, Resources, or Users. Try Genesis 1:1 or a phrase from a verse. Articles and commentary are searched in the current project.",
      "Choose Resources to find people and places, maps, historical events, Strong’s concordance, or the offline library. Try Jerusalem, map Jerusalem, or Fall of Samaria. Exact verse references remain first in All; the Resources filter searches public reference tools, not private project writing. Open Research → Resources to browse the available tools.",
      "From Browse texts, choose Sections (labeled Works by section on larger screens) to browse works organized into sections rather than chapter and verse.",
      "On a phone, open the … menu beside search and choose Browse books. On a computer, use the book icon beside search. The book browser starts with the active project’s preferred religion, or your profile’s religion when the project has no preference. Go back to All religions to see the other paths. Each path opens the same shared book and keeps your project active. You do not need an account to read.",
    ],
  },
  {
    title: "Read and study Hebrew and Greek",
    icon: ScanText,
    steps: [
      "Read Hebrew or Greek alongside the English translation. Your selected religion in Profile changes reader labels, not the texts or the passages: Judaism uses Tanakh and names like Bereishit; Christianity uses Old Testament and Genesis; otherwise you see Hebrew Bible and Genesis.",
      "Scroll up or down to keep reading. When you’re not typing, the search field shows the chapter at the top of the reader. Open Reader options from the top bar on a computer, or from the … menu beside search on a phone. Choose your languages and layout first. Hebrew options appear only while Hebrew is displayed. Compare translation shows another available English edition without changing your project or saved edits.",
      "Tap or click a word in the original text to open its study card. When data is available, the card gives the transliteration, grammatical details, and a definition. On a phone it opens from the bottom of the screen.",
      "Choose References on the word card to see indexed verse matches from the same language. Switch between Original and Translation, choose Load more references if available, or open a verse without leaving your current project. Reference snippets use the public translation.",
    ],
  },
  {
    title: "Create a project",
    icon: FolderPlus,
    steps: [
      "Sign in on a phone, tablet, or computer. Use Create project if you have none, or the create-new-project option in the project menu. Enter a name and create the project. No book selection is required.",
      "Your active project appears at the top of the sidebar on a computer, or just below search on a phone. Open that project menu to see the current project and switch to another one without losing your passage. Check the project name before editing; your work stays in the selected project. Use Editor to return to your writing.",
    ],
  },
  {
    title: "View project details",
    icon: ChartBar,
    steps: [
      "Open the project menu and choose the … icon beside a project to open its Basic details without switching the reader. Choose the project management link in the menu to see your project list.",
      "Under project Settings, owners can set Verse numbering to Hebrew Bible or Standard English Bible numbering. Reader labels, search and chapter selection use the project choice; saved links and notes still point to the same verses.",
      "Basic details starts with the project icon, name, About, start date and contributor or member count. Select a pencil to edit a field; press Escape to cancel, or Undo after saving. Project progress shows unresolved replies and Book coverage. Only books with a translation edit, article, or commentary are listed. Choose Canon for book order or Progress to see the most-covered books first. Editors can rename the project without changing its link.",
    ],
  },
  {
    title: "Edit the English translation",
    icon: Pencil,
    steps: [
      "Open a book in your project and select the pencil beside its English text on desktop, or long-press a translation on a touch screen and select Edit. With Editor or Admin access, or Custom access that allows translation edits, you can edit it right there. Change the wording or use Add footnote, then choose Save translation.",
      "The first saved translation edit locks the chosen base edition for the project. The first-edit prompt lets you continue or cancel; simply opening the editor does not lock it. Edits stay in the project, and Reset to base English restores the base wording without unlocking the edition. In Reader options, Project coverage shows two optional lines beside the verse numbers: commentary and saved translation edits. Adjacent covered verses share a continuous line; a gap means no saved work of that type. Choose each color or turn either line off.",
    ],
  },
  {
    title: "Write and discuss commentary",
    icon: FilePenLine,
    steps: [
      "Tap or click a verse to open commentary on the right, or in a slide-over on a phone. Choose Add commentary for the first note, or a + between notes to insert one at that spot. Use the … menu to edit, or the up and down arrows to move a card within its verse. Long notes start with a short preview; choose View more to read the full note and its footnotes.",
      "After you move a note, the order is saved for the project. Collaborators with that verse open see the new order when their connection receives the update.",
      "Use Expand commentary editor for more writing room. Formatting and footnotes stay at the top, and spelling suggestions follow your browser or keyboard settings. In Advanced you can pick a style or set an ending verse. Callouts need a title.",
      "Use Reference article while writing commentary to find an article in the current project and link to it without copying its text.",
      "Open Replies to discuss a note. Editors and Consultants can change or delete only their own eligible posts. The original commentary author can resolve replies when permitted, and Admins can moderate any thread in the project.",
    ],
  },
  {
    title: "Write articles",
    icon: NotebookText,
    steps: [
      "Open Articles from the desktop sidebar or More on a phone to manage your project’s articles. From the reader, open the chapter’s Articles panel to work in Project, Book, Chapter, or Parshah sections where applicable.",
      "Editors can add articles and reorder them using the up and down arrows. Use the … button to edit or delete an article. Articles have required titles and a full-page editor for headings, lists, and other formatting. Select a passage to attach it to a private note; notes and replies stay in the project and do not appear in the PDF. Select Hide title to leave the title out of the PDF without removing it from the project.",
    ],
  },
  {
    title: "Review replies and mentions",
    icon: MessageSquareCheck,
    steps: [
      "Open Review from the desktop sidebar or phone navigation. Check My commentary (or Unresolved) for replies to your commentary. Check Mentions & replies (or Mentions) for replies that tag you and direct replies when shown. Review follows your active project. Use Show resolved and the collaborator filter when available.",
      "Select an item to jump to the original discussion. Reply or resolve it when you have permission. If a reply has its own replies, use the original discussion to read them. Reopen a resolved discussion when you have permission. The project menu shows review counts where available.",
    ],
  },
  {
    title: "Export a PDF",
    icon: FileDown,
    steps: [
      "Open Export from Project Details, the desktop sidebar or More on a phone. Choose the books or chapters, what to include, and the trim size. Then choose Build preview to check the page count. A computer or tablet can show the embedded PDF. On a phone, if Open PDF is available, use it to view the current preview in a new tab; otherwise use Download.",
      "PDFs inherit the project’s verse numbering unless you pick a different option for that export. Article placement puts articles inline or on separate pages before each section. A section heading still appears when an individual article title is hidden.",
      "If the preview falls outside the hardcover page limits, you can still download a standard PDF with the same settings. An eligible preview offers a KDP hardcover PDF instead. If you change settings, build a new preview before opening or downloading the updated file.",
    ],
  },
  {
    title: "Manage your account and profile",
    icon: UserRound,
    steps: [
      "Open Settings from the bottom of the desktop sidebar or More on a phone. Choose Account to see your sign-in email and edit your full name. Choose Security to change your password; you’ll need your current password.",
      "Open Profile from the desktop sidebar or More on a phone. Choose Edit and review your privacy settings to control what other people can see. Your private account details are separate from your public profile. Review your display name, username and profile visibility before publishing. Your private account name is separate from your public profile.",
    ],
  },
  {
    title: "Invite a collaborator",
    icon: UsersRound,
    steps: [
      "As the project owner, open Project Details, choose Manage users, then expand Invite collaborators and enter their email address. Editor is the default. Pick Consultant for replies only, Viewer for read-only access, Admin for editing and moderation, or Custom to choose individual permissions.",
      "Choose Create link, then Copy link beside the pending invitation. Send the copied email-bound link yourself. Your collaborator accepts by signing in with the address you entered. Revoke the link if you no longer want to share it. To change someone’s access after they join, expand Manage access beside them under People.",
    ],
  },
] as const;

export default function UserGuidePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-5 px-4 py-5 sm:px-6 sm:py-8">
      <InformationPageHeading title="User Guide" icon={<BookOpenText strokeWidth={1.5} />} back={{ href: "/settings", label: "Back to Settings" }}>
        <p className="max-w-prose text-sm leading-relaxed text-fg-secondary-elevated">
          Study Scripture, turn your research into commentary and articles, work with collaborators, and prepare a manuscript for export.
        </p>
      </InformationPageHeading>
      {sections.map(({ title, steps, icon: Icon }) => (
        <section key={title} className="flex min-w-0 flex-col gap-3 rounded-2xl border border-border-strong bg-surface p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-xl leading-snug font-semibold"><Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.5} /> {title}</h2>
          <ol className="flex max-w-prose list-decimal flex-col gap-2 ps-6 leading-relaxed">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
      <section className="grid gap-2 rounded-2xl border border-border-strong bg-surface p-4 sm:p-5">
        <h2 className="text-xl font-semibold">Need help?</h2>
        <p>Email <a href={PUBLIC_SUPPORT_MAILTO} className="inline-flex min-h-11 items-center underline underline-offset-4">{PUBLIC_SUPPORT_EMAIL}</a> for questions or feedback.</p>
      </section>
    </main>
  );
}
