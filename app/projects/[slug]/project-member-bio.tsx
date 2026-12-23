import { ChevronDown } from "lucide-react";
import { compactMemberBio } from "@/lib/project-member-bios";

export function ProjectMemberBio({bio}:{bio:string}){
  const {text,more}=compactMemberBio(bio);
  const content="min-w-0 whitespace-pre-wrap text-sm leading-relaxed text-fg-secondary [overflow-wrap:anywhere]";
  return <div className="min-w-0 px-3 pb-3" data-project-member-bio>
    {more?<details className="group/bio min-w-0">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg focus-visible:outline-2 focus-visible:outline-focus-ring [&::-webkit-details-marker]:hidden">
        <span className="min-w-0 flex-1"><span className="text-xs font-medium text-fg-secondary">Bio</span><span dir="auto" className={`${content} block group-open/bio:hidden`}>{text}</span></span>
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-fg-secondary group-open/bio:rotate-180"/>
      </summary>
      <p dir="auto" className={content}>{bio}</p>
    </details>:<><p className="text-xs font-medium text-fg-secondary">Bio</p><p dir="auto" className={content}>{text}</p></>}
  </div>;
}
