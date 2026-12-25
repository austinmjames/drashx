// Audience proof (#241) and preview cards (#577) with synthetic data. Not part of the app.
import { createRoot } from "react-dom/client";
import { AudienceProof } from "../../app/for/audience-proof";
import { PreviewWork } from "../../app/components/preview-work";
import { PreviewPicker } from "../../app/projects/[slug]/publication/preview-picker";
import type { WorkPreview } from "../../lib/public-work-publication";

const base = { reference: "Genesis 1:3", byline: "Synthetic Author", publishedAt: "2026-12-20T00:00:00Z", long: false } as const;
const works: WorkPreview[] = [
  { ...base, id: "a", kind: "commentary", title: "Speech and light", opening: "The command and its result use almost the same words.".repeat(12), long: true },
  { ...base, id: "b", kind: "article", title: "עיון קצר בפרק א", opening: "פתיחה קצרה לפרק הראשון." },
  { ...base, id: "c", kind: "article", title: "AnExtremelyLongUnbrokenSyntheticHeadingToCheckWrappingOnNarrowPhoneScreens", byline: null, opening: "Short." },
];
const verse = { reference: "Genesis 1:3", href: "#", hebrew: true, edition: "JPS 1917", original: "וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃", english: "And God said: ‘Let there be light.’ And there was light." };
createRoot(document.getElementById("root")!).render(<main className="mx-auto grid w-full min-w-0 max-w-5xl grid-cols-[minmax(0,1fr)] gap-6 px-4 py-5">
  <PreviewWork works={works} />
  <div dir="rtl"><PreviewWork works={works} /></div>
  <PreviewWork works={works.slice(1, 2)} />
  <PreviewWork works={[]} />
  <PreviewPicker initial={{ revision: 1, shown: false, works: works.map((work, i) => ({ ...work, chosen: i < 2 })) }} save={async () => ({ ok: false, error: "Your published pieces changed. Reload and choose again." })} />
  {(["authors", "translators", "readers"] as const).map(audience => <AudienceProof key={audience} audience={audience} {...verse} />)}
</main>);
