import { BookText,ChevronDown,FileText,Languages } from "lucide-react";
import type {ReactNode} from "react";
import { contributionShare } from "@/lib/project-member-contributions";
import { writingWords,type ProjectWordContributions,type WordContributionCounts } from "@/lib/project-word-contributions";

const number=(n:number)=>n.toLocaleString("en-US");
const countText=(n:number)=>`${number(n)} ${n===1?"word":"words"}`;
const share=(n:number,total:number)=>contributionShare(n,total);
export function WordContributionLegend({value}:{value:ProjectWordContributions}){
 const total=writingWords(value.totals),unknown=writingWords(value.unassigned),other=writingWords(value.other);
 return <section aria-label="Project word contributions" className="grid gap-2 rounded-2xl bg-md-surface-container p-3 text-sm">
  <h3 className="font-medium">Manuscript contributions</h3>
  <p className="text-xs text-fg-secondary">{countText(total)} in current saved commentary and articles. Source Scripture, replies and generated references are excluded. Translation changes are tracked separately by latest saved editor, not original authorship.</p>
  {(unknown>0||other>0||value.unassigned.translations>0||value.other.translations>0||value.unmeasuredTranslations>0)&&<dl className="grid gap-1 border-t border-border-subtle pt-2 text-xs">
   {unknown>0&&<div className="flex justify-between gap-2"><dt>Unassigned writing</dt><dd className="tabular-nums">{countText(unknown)} ({share(unknown,total)})</dd></div>}
   {other>0&&<div className="flex justify-between gap-2"><dt>Other retained or unavailable writing</dt><dd className="tabular-nums">{countText(other)} ({share(other,total)})</dd></div>}
   {value.unassigned.translations>0&&<div className="flex justify-between gap-2"><dt>Unassigned translation changes</dt><dd>{countText(value.unassigned.translations)}</dd></div>}
   {value.other.translations>0&&<div className="flex justify-between gap-2"><dt>Other retained translation changes</dt><dd>{countText(value.other.translations)}</dd></div>}
   {value.unmeasuredTranslations>0&&<div className="flex justify-between gap-2"><dt>Saved translations without measurable source</dt><dd>{number(value.unmeasuredTranslations)}</dd></div>}
  </dl>}
  <details className="group"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-xs text-md-primary focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden"><span className="flex-1">How percentages are calculated</span><ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180"/></summary><p className="text-xs text-fg-secondary">Writing shares compare each record author’s current title and body words with all saved writing in this project. Translation shares compare added or replaced word occurrences against the currently available recorded source edition, ignoring case and reordering. Translations without a recorded measurable source are not credited. Articles without recorded authors are unassigned. Earlier edits cannot be assigned precisely to individual editors. These estimates are not formal author credits or judgments of contribution quality.</p></details>
 </section>;
}
export function MemberWordContributions({counts,totals,unassigned,children}:{counts:WordContributionCounts;totals:WordContributionCounts;unassigned:WordContributionCounts;children?:ReactNode}){
 const writing=writingWords(counts),totalWriting=writingWords(totals),wordShare=totalWriting>writingWords(unassigned)?share(writing,totalWriting):null,translationShare=totals.translations>unassigned.translations?share(counts.translations,totals.translations):null;
 const categoryShare=(kind:"commentary"|"articles")=>totals[kind]>unassigned[kind]?share(counts[kind],totals[kind]):null;
 const categoryText=(kind:"commentary"|"articles"|"translations",percentage:string|null)=>totals[kind]>0&&totals[kind]===unassigned[kind]?"Not attributed":number(counts[kind])+" / "+number(totals[kind])+(percentage?" · "+percentage:"");
 return <div data-member-word-contributions className="grid gap-1 px-3 pb-2 text-xs">
  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
   <span className="inline-flex items-center gap-1 font-medium text-fg-primary"><BookText aria-hidden="true" className="size-4 text-md-primary"/> Writing {totalWriting>0&&totalWriting===writingWords(unassigned)?<span className="font-normal text-fg-secondary">not attributed</span>:writing===0&&writingWords(unassigned)>0?<span className="font-normal text-fg-secondary">no recorded words</span>:<>{wordShare??"—"} <span className="font-normal text-fg-secondary">· {countText(writing)}</span></>}</span>
   {translationShare&&<span className="inline-flex items-center gap-1 text-fg-secondary"><Languages aria-hidden="true" className="size-4"/> Translation changes {translationShare} · {countText(counts.translations)}</span>}
  </div>
  <details className="group rounded-lg"><summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 text-fg-secondary focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden"><span className="flex-1">Contribution breakdown</span><ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180"/></summary>
   <ul aria-label="Word contribution breakdown" className="grid gap-1 pb-2 text-fg-secondary">
    <li className="flex items-center gap-2"><BookText aria-hidden="true" className="size-4 shrink-0"/><span className="flex-1">Commentary words</span><span className="tabular-nums">{categoryText("commentary",categoryShare("commentary"))}</span></li>
    <li className="flex items-center gap-2"><FileText aria-hidden="true" className="size-4 shrink-0"/><span className="flex-1">Article words</span><span className="tabular-nums">{categoryText("articles",categoryShare("articles"))}</span></li>
    <li className="flex items-center gap-2"><Languages aria-hidden="true" className="size-4 shrink-0"/><span className="flex-1">Translation changes (latest editor)</span><span className="tabular-nums">{categoryText("translations",translationShare)}</span></li>
   </ul>{children}
  </details>
 </div>;
}
