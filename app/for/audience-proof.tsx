import Link from "next/link";
import type { Audience } from "@/lib/audience-pages";

const label = "text-sm font-medium text-fg-secondary";
/** Real public text with clearly labelled sample writing. Nothing here comes from a user's project. */
export function AudienceProof({ audience, reference, href, hebrew, edition, original, english }: { audience: Audience; reference: string; href: string; hebrew: boolean; edition: string; original: string | null; english: string | null }) {
  return <div className="mt-5 grid min-w-0 gap-3 lg:grid-cols-2">
    <article className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4 sm:p-6">
      <h3 className="font-semibold">{reference}</h3>
      {original && <p lang={hebrew ? "he" : "grc"} dir={hebrew ? "rtl" : "ltr"} className={hebrew ? "scripture-he" : "scripture-grc"}>{original}</p>}
      {audience !== "readers" && english && <div><p className={label}>{edition}</p><p className="leading-7">{english}</p></div>}
    </article>
    <article className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4 sm:p-6">
      {audience === "readers" ? <><h3 className={label}>{edition}</h3><p className="leading-7">{english}</p><Link href={href} className="inline-flex min-h-11 w-fit items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Read the chapter</Link></>
        : audience === "authors" ? <><p className={label}>Sample note</p><h3 className="font-semibold">Speech and light</h3><p className="leading-7">The command and its result use almost the same Hebrew words: <bdi lang="he" dir="rtl">יהי אור</bdi>, then <bdi lang="he" dir="rtl">ויהי אור</bdi>. Watch for this pattern through the rest of the chapter.</p></>
          : <><p className={label}>Sample project translation</p><p className="leading-7">In the beginning, God created the skies and the land.</p><p className={label}>Sample note</p><p className="leading-7"><bdi lang="he" dir="rtl">שמים</bdi> can mean the visible sky as well as the heavens, so this version uses the plainer word.</p></>}
    </article>
  </div>;
}
