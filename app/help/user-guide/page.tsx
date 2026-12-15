import Link from "next/link";
import { BookOpen, BookOpenText, FilePenLine, FolderPlus, Languages, ScanText, UsersRound } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import type { Metadata } from "next";

const description =
  "Learn to open books, study Hebrew and Greek words, create projects, work with English translations, and invite collaborators.";

export const metadata: Metadata = {
  title: "User Guide · DrashX",
  description,
};

const sections = [
  {
    title: "Open a book",
    icon: BookOpen,
    steps: [
      "Use the search field in the header to find a book, chapter, or verse. Try Genesis 1:1 or John 1:1, then choose the matching result.",
      "Choose Library in the top navigation on desktop or the bottom tab bar on a phone. Browse to a book and pick a chapter. Scroll to continue into the next chapter.",
    ],
  },
  {
    title: "Read and study Hebrew and Greek",
    icon: ScanText,
    steps: [
      "Read the Hebrew text in the Tanakh or the Greek text in the New Testament alongside the English translation.",
      "Tap or click a word in the original text to open its study card. When data is available, the card gives the transliteration, grammatical details, and a definition. On a phone it opens from the bottom of the screen.",
    ],
  },
  {
    title: "Create a project",
    icon: FolderPlus,
    steps: [
      "Sign in on a phone, tablet, or computer and open Projects. Choose New project, enter a name, and add at least one book or a category. Nothing is selected by default.",
      "Use Add another to add more books or categories. Choose Create project when you’re ready. Projects you create and ones you join appear together.",
    ],
  },
  {
    title: "Edit the English translation",
    icon: Languages,
    steps: [
      "Open a book in your project and tap the translation edit icon beside a verse. With Edit access, change the wording or use Add footnote, then choose Save translation.",
      "Your changes apply only to that project. Choose Reset to base English to undo an edit. The base translation and the original Hebrew or Greek are unchanged.",
    ],
  },
  {
    title: "Write and discuss commentary",
    icon: FilePenLine,
    steps: [
      "Select a verse in the project reader. Commentary appears in the right pane on a larger screen or in a slide-over on a phone. Editors can add or edit a note, and use the arrow buttons to reorder notes.",
      "Use the formatting toolbar and Add footnote while writing. Footnote markers appear in gray braces. Project members can post replies without changing the commentary itself.",
      "A reply’s author can edit or delete it. A project owner can also delete it. Only the commentary author can resolve a reply.",
    ],
  },
  {
    title: "Invite a collaborator",
    icon: UsersRound,
    steps: [
      "As the project owner, open the project’s Invites section on a tablet or computer and enter your collaborator’s email address. Choose View to let them read and reply without changing the project text, or Edit to let them make changes.",
      "Choose Create link, then copy and share the link yourself. DrashX doesn’t send an email. The invitation is accepted when your collaborator signs in with the invited email address.",
    ],
  },
] as const;

export default function UserGuidePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="grid gap-3 rounded-[1.75rem] border border-border-strong bg-surface-elevated p-5 sm:p-7">
        <BookOpenText aria-hidden="true" className="size-7" strokeWidth={1.5} />
        <h1 className="font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">User Guide</h1>
        <p className="max-w-prose leading-relaxed text-fg-secondary-elevated">
          Read scripture, study the original languages, and set up a workspace with collaborators.
        </p>
      </header>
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
      <Link href="/settings" className={`${accountSecondaryButtonClass} w-fit`}>Back to Settings</Link>
    </main>
  );
}
