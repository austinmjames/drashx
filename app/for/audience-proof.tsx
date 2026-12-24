import Link from "next/link";
import { ArrowDown, ArrowUp, ChevronDown, Ellipsis, MessageCircle } from "lucide-react";
import { commentaryAuthorClass, commentaryFrameClass, commentaryTextClass } from "@/app/components/commentary-card-frame";
import { ProfileAvatar } from "@/app/components/profile-avatar";
import type { Audience } from "@/lib/audience-pages";

const label = "text-sm font-medium text-fg-secondary";
/** A picture of the real commentary card. Its buttons are decoration, so nothing here can be pressed or focused. */
function SampleCommentary({ title, children }: { title: string; children: React.ReactNode }) {
  const icon = "inline-flex size-11 items-center justify-center text-fg-secondary-elevated";
  return <article aria-label="Sample commentary" className={`${commentaryFrameClass} content-start self-start`}>
    <header className="flex min-w-0 items-center justify-between gap-2">
      <div className={commentaryAuthorClass}><ProfileAvatar style={null} /><span>Sample author</span></div>
      <div aria-hidden="true" className="flex shrink-0"><span className={`${icon} opacity-40`}><ArrowUp className="size-4" /></span><span className={icon}><ArrowDown className="size-4" /></span><span className={icon}><Ellipsis className="size-5" /></span></div>
    </header>
    <h3 className="font-semibold wrap-anywhere">{title}</h3>
    <p className={commentaryTextClass}>{children}</p>
    <div aria-hidden="true" className="flex min-h-11 items-center gap-1.5 border-t border-border-subtle px-2 pt-0.5 text-sm text-fg-secondary-elevated"><MessageCircle className="size-4" />Reply<ChevronDown className="ms-auto size-4" /></div>
  </article>;
}
/** Real public text with clearly labelled sample writing. Nothing here comes from a user's project. */
export function AudienceProof({ audience, reference, href, hebrew, edition, original, english }: { audience: Audience; reference: string; href: string; hebrew: boolean; edition: string; original: string | null; english: string | null }) {
  return <div className="mt-5 grid min-w-0 gap-3 lg:grid-cols-2">
    <article className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4 sm:p-6">
      <h3 className="font-semibold">{reference}</h3>
      {original && <p lang={hebrew ? "he" : "grc"} dir={hebrew ? "rtl" : "ltr"} className={hebrew ? "scripture-he" : "scripture-grc"}>{original}</p>}
      {audience !== "readers" && english && <div><p className={label}>{edition}</p><p className="leading-7">{english}</p></div>}
    </article>
    {audience === "readers" ? <article className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4 sm:p-6">
      <h3 className={label}>{edition}</h3><p className="leading-7">{english}</p><Link href={href} className="inline-flex min-h-11 w-fit items-center font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-focus-ring">Read the chapter</Link>
    </article> : audience === "authors" ? <SampleCommentary title="Speech and light">The command and its result use almost the same Hebrew words: <bdi lang="he" dir="rtl">יהי אור</bdi>, then <bdi lang="he" dir="rtl">ויהי אור</bdi>. Watch for this pattern through the rest of the chapter.</SampleCommentary>
      : <div className="grid min-w-0 content-start gap-3"><article className="grid min-w-0 content-start gap-3 rounded-2xl bg-md-surface-container p-4 sm:p-6"><h3 className={label}>Sample project translation</h3><p className="leading-7">In the beginning, God created the skies and the land.</p></article>
        <SampleCommentary title="Why “skies”?"><bdi lang="he" dir="rtl">שמים</bdi> can mean the visible sky as well as the heavens, so this version uses the plainer word.</SampleCommentary></div>}
  </div>;
}
