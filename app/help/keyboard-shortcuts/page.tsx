import { infoPillClass } from "@/app/components/neutral-pill";
import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata } from "@/lib/public-page-metadata";
import { InformationPageHeading } from "@/app/components/information-page-heading";
import type { Metadata } from "next";

export const metadata: Metadata = publicMetadata("Keyboard shortcuts · DrashX", "Learn useful DrashX keyboard shortcuts for reading, search and writing.", "/help/keyboard-shortcuts");

const shortcutGroups = [
  {
    title: "Search",
    shortcuts: [{ keys: [["Ctrl", "K"], ["Command", "K"]], action: "Go to search from any page." }],
  },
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
    title: "Reader panel",
    shortcuts: [
      { keys: [["Ctrl", "."], ["Command", "."]], action: "Open or close the panel for the chosen verse." },
      { keys: [["Left Arrow"], ["Right Arrow"]], action: "Switch between Commentary, Research and Notes when a tab is focused, or resize when a divider is focused." },
      { keys: [["Esc"]], action: "Return from the large map or timeline to the text." },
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
    <main className={pageFrame()}>
      <InformationPageHeading title="Keyboard shortcuts" back={{ href: "/help/user-guide", label: "Back to User Guide" }}>
        <p className="text-sm leading-relaxed text-fg-secondary">
          Use Ctrl on Windows and Linux, or Command on Mac. Press keys joined by + together.
        </p>
      </InformationPageHeading>
      <div className="space-y-6">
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
                        <kbd className={`${infoPillClass} font-mono`}>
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
