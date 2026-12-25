import { BookOpen, Languages, MessageCircle } from "lucide-react";
import { CONTRIBUTION_CATEGORIES, contributionShare,type ContributionCounts } from "@/lib/project-member-contributions";

const info={
 replies:{label:"Replies",Icon:MessageCircle},
 commentary:{label:"Commentary entries",Icon:BookOpen},
 translations:{label:"Verses with latest translation edits",Icon:Languages},
} as const;
export function ContributionLegend(){
 return <div className="grid gap-1 text-xs text-fg-secondary">
  <p>Current contributions in this project. Shares compare with the whole project, including retained work.</p>
  <div className="flex flex-wrap gap-x-3 gap-y-1">
   <span className="inline-flex items-center gap-1"><MessageCircle className="size-3.5" aria-hidden="true"/> Replies and article discussion</span>
   <span className="inline-flex items-center gap-1"><BookOpen className="size-3.5" aria-hidden="true"/> Commentary</span>
   <span className="inline-flex items-center gap-1"><Languages className="size-3.5" aria-hidden="true"/> Latest saved translation edits</span>
  </div>
 </div>;
}
export function MemberContributionCounts({counts,totals}:{counts:ContributionCounts;totals:ContributionCounts}){
 return <ul aria-label="Contribution counts" data-member-contribution-counts className="flex flex-wrap gap-1.5 px-3 pb-2 text-xs text-fg-secondary">
  {CONTRIBUTION_CATEGORIES.map(category=>{
    const {Icon,label}=info[category],count=counts[category],total=totals[category],share=contributionShare(count,total);
    return <li key={category} data-contribution-category={category} title={label+": "+count+" of "+total+(share?" ("+share+")":"")} className="inline-flex min-w-0 items-center gap-1 rounded-full bg-md-surface-high px-2.5 py-1">
      <span className="sr-only">{label}: {count} of {total}{share?", "+share:""}</span>
      <Icon aria-hidden="true" className="size-3.5 shrink-0"/>
      <span aria-hidden="true" className="font-medium tabular-nums text-fg-primary">{count}</span>
      {share&&<span aria-hidden="true" className="tabular-nums">{share}</span>}
    </li>;
  })}
 </ul>;
}
