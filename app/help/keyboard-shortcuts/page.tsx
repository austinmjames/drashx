import { Keyboard } from "lucide-react";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Keyboard Shortcut Guide · DrashX",
  description: "Keyboard shortcuts for the DrashX reader, word study, and profile menu.",
};

const shortcutGroups = [
  {
    title: "Reader preferences",
    shortcuts: [
      {
        keys: [["Ctrl", "Shift", "L"], ["Command", "Shift", "L"]],
        action: "Cycle through Light, Dark, and System themes.",
      },
      {
        keys: [["Ctrl", "Shift", "P"], ["Command", "Shift", "P"]],
        action: "Switch between Side by Side and Stacked. The reader stays stacked on phones.",
      },
    ],
  },
  {
    title: "Word study",
    shortcuts: [
      { keys: [["Down Arrow"]], action: "Open Word study from a focused word and move focus into its card." },
      { keys: [["Left Arrow"], ["Right Arrow"]], action: "Switch tabs when Info or References is focused." },
    ],
  },
  {
    title: "Open panels",
    shortcuts: [
      {
        keys: [["Esc"]],
        action: "Close the open reader options, word study, chapter picker, project menu, profile menu, or commentary panel on phones.",
      },
      {
        keys: [["Tab"]],
        action: "Move forward through the reader options or profile menu. From the last control, return to the first.",
      },
      {
        keys: [["Shift", "Tab"]],
        action: "Move backward through the reader options or profile menu. From the first control, return to the last.",
      },
    ],
  },
];

export default function KeyboardShortcutsPage() {
  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
      <header className="grid gap-3 rounded-3xl bg-md-surface-container p-5 sm:p-7">
        <span className="inline-flex size-12 items-center justify-center rounded-2xl bg-md-secondary-container text-md-on-secondary-container"><Keyboard aria-hidden="true" className="size-6" /></span>
        <h1 className="text-3xl font-semibold leading-tight">Keyboard Shortcut Guide</h1>
        <p className="leading-relaxed">
          Use Ctrl on Windows and Linux, or Command on Mac. Press keys joined by + together.
        </p>
      </header>
      <div className="mt-8 space-y-8">
        {shortcutGroups.map(({ title, shortcuts }) => (
          <section key={title} className="space-y-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            <dl className="divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-4">
              {shortcuts.map(({ keys, action }) => (
                <div key={action} className="grid min-w-0 gap-2 py-3 sm:grid-cols-2 sm:gap-4">
                  <dt className="flex flex-wrap items-start gap-x-2 gap-y-1 text-sm leading-6">
                    {keys.map((combination, index) => (
                      <span key={combination.join("+")} className="inline-flex flex-wrap items-center gap-1">
                        {index > 0 && <span>or</span>}
                        <kbd className="rounded-md bg-md-secondary-container px-2 font-mono text-md-on-secondary-container">
                          {combination.join(" + ")}
                        </kbd>
                      </span>
                    ))}
                  </dt>
                  <dd className="leading-relaxed">{action}</dd>
                </div>
              ))}
            </dl>
          </section>
        ))}
      </div>
    </main>
  );
}
