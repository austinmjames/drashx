import Image from "next/image";

const spreads = {
  opening: { pages: ["018", "019"], passage: "Job 1:1–6" },
  commentary: { pages: ["184", "185"], passage: "Job 25:1–26:1" },
} as const;

/** Two facing pages from the public Job sample book. */
export function SampleSpread({ spread }: { spread: keyof typeof spreads }) {
  const { pages, passage } = spreads[spread];
  return <figure className="grid min-w-0 gap-3 rounded-2xl bg-md-surface-container p-3 sm:p-6">
    <div className="mx-auto grid w-full max-w-3xl grid-cols-2 gap-1">
      {pages.map((page, index) => <Image key={page} unoptimized src={`/marketing/job-study/pages/${page}.webp`} width={700} height={1000} loading="lazy" className="h-auto w-full rounded border border-border-subtle"
        alt={index ? `Facing page of ${passage}: the Hebrew text, with the commentary continued below.` : `Sample book page of ${passage}: the English text, with commentary and footnotes below.`} />)}
    </div>
    <figcaption className="text-center text-sm text-fg-secondary">Facing pages from our sample book of Job.</figcaption>
  </figure>;
}
