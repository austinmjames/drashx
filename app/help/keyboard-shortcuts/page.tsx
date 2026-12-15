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
    title: "Open panels",
    shortcuts: [
      {
        keys: [["Esc"]],
        action: "Close the reader options, word study card, or profile menu when open.",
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
      <header className="space-y-3">
        <h1 className="text-3xl font-semibold leading-tight">Keyboard Shortcut Guide</h1>
        <p className="leading-relaxed">
          Use Ctrl on Windows and Linux, or Command on Mac. Press keys joined by + together.
        </p>
      </header>
      <div className="mt-8 space-y-8">
        {shortcutGroups.map(({ title, shortcuts }) => (
          <section key={title} className="space-y-3">
            <h2 className="text-xl font-semibold">{title}</h2>
            <dl className="divide-y divide-border-control border-y border-border-control">
              {shortcuts.map(({ keys, action }) => (
                <div key={action} className="grid min-w-0 gap-2 py-3 sm:grid-cols-2 sm:gap-4">
                  <dt className="flex flex-wrap items-start gap-x-2 gap-y-1 text-sm leading-6">
                    {keys.map((combination, index) => (
                      <span key={combination.join("+")} className="inline-flex flex-wrap items-center gap-1">
                        {index > 0 && <span>or</span>}
                        <kbd className="rounded border border-border-control px-1.5 font-mono">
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
