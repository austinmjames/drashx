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
    steps: [
      "Use the search field in the header to find a book, chapter, or verse. Try Genesis 1:1 or John 1:1, then choose the matching result.",
      "You can also open the book browser, choose a book, and pick a chapter. Scroll to continue reading into the next chapter.",
    ],
  },
  {
    title: "Read and study Hebrew and Greek",
    steps: [
      "Read the Hebrew text in the Tanakh or the Greek text in the New Testament alongside the English translation.",
      "Tap or click a word in the original text to open its study card. When data is available, the card gives the transliteration, grammatical details, and a definition. On a phone it opens from the bottom of the screen.",
    ],
  },
  {
    title: "Create a project",
    steps: [
      "Sign in and open Projects. Choose New project, enter a name, and select one or more books for your workspace.",
      "Create the project, then open it from the Projects list. Projects you create and projects you’ve joined appear in that list.",
    ],
  },
  {
    title: "Edit the English translation",
    steps: [
      "Project translation editing is planned and not yet available. For now, the reader displays the base English translation.",
      "A future project edit will change the English for that project only. It won’t overwrite the base translation or the original Hebrew or Greek.",
    ],
  },
  {
    title: "Invite a collaborator",
    steps: [
      "As the project owner, open the project’s Invite section and enter your collaborator’s email address. Choose View for read-only access or Edit to let them make changes.",
      "Choose Create link, then copy and share the link yourself. DrashX doesn’t send an email. The invitation is accepted when your collaborator signs in with the invited email address.",
    ],
  },
] as const;

export default function UserGuidePage() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <h1 className="text-[28px] leading-tight font-semibold">User Guide</h1>
        <p className="max-w-prose leading-relaxed text-fg-secondary">
          Read scripture, study the original languages, and set up a workspace with collaborators.
        </p>
      </header>
      {sections.map(({ title, steps }) => (
        <section key={title} className="flex min-w-0 flex-col gap-3">
          <h2 className="text-xl leading-snug font-semibold">{title}</h2>
          <ol className="flex max-w-prose list-decimal flex-col gap-2 ps-6 leading-relaxed">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
      ))}
    </main>
  );
}
