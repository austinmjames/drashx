import Link from "next/link";
import type { ReactNode } from "react";
import type { GuideBlock } from "@/lib/guides";

const linkClass = "underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring";
const greek = /([\u0370-\u03FF\u1F00-\u1FFF]+(?:\s+[\u0370-\u03FF\u1F00-\u1FFF]+)*)/;

/** Shows **bold**, *italic*, [links](/path) and Greek words. Nothing else is markup. */
export function GuideText({ text }: { text: string }): ReactNode {
  return text.split(/(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\(\/[^)]*\))/).map((part, index) => {
    if (part.startsWith("**")) return <strong key={index} className="font-semibold">{part.slice(2, -2)}</strong>;
    if (part.startsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = /^\[([^\]]+)\]\((\/[^)]*)\)$/.exec(part);
    if (link) return <Link key={index} href={link[2]} prefetch={false} className={linkClass}>{link[1]}</Link>;
    return part.split(greek).map((run, place) => place % 2 ? <bdi key={`${index}-${place}`} lang="grc" dir="ltr">{run}</bdi> : run);
  });
}

export function GuideBlocks({ blocks }: { blocks: readonly GuideBlock[] }) {
  return blocks.map((block, index) => {
    if (typeof block === "string") return <p key={index} className="max-w-prose leading-7"><GuideText text={block} /></p>;
    if ("list" in block) return <ul key={index} className="grid max-w-prose list-disc gap-2 ps-6 leading-7">{block.list.map(item => <li key={item}><GuideText text={item} /></li>)}</ul>;
    if ("quote" in block) return <div key={index} className="grid max-w-prose gap-3 rounded-2xl bg-md-surface-container p-4 leading-7 sm:p-6">{block.quote.map(line => <p key={line}><GuideText text={line} /></p>)}</div>;
    // Rows stack on a phone, so the table never scrolls sideways.
    return <table key={index} className="w-full max-w-prose text-start leading-7 max-sm:block">
      <thead className="max-sm:sr-only"><tr>{block.table.head.map(cell => <th key={cell} scope="col" className="py-2 pe-4 text-start align-bottom text-sm font-semibold">{cell}</th>)}</tr></thead>
      <tbody className="divide-y divide-border-subtle border-t border-border-subtle max-sm:block">{block.table.rows.map(([first, ...cells]) => <tr key={first} className="max-sm:block max-sm:py-3">
        <th scope="row" className="text-start align-top font-semibold max-sm:block sm:py-3 sm:pe-4 sm:whitespace-nowrap">{first}</th>
        {cells.map(cell => <td key={cell} className="align-top max-sm:block sm:py-3 sm:pe-4"><GuideText text={cell} /></td>)}
      </tr>)}</tbody>
    </table>;
  });
}
