"use client";
import {useRouter} from "next/navigation";
import {SelectMenu} from "@/app/components/select-menu";
import {feedbackAbout,feedbackSurfaces,type FeedbackSurface} from "@/lib/voluntary-feedback";

export type FeedbackFilter={period:"7"|"30"|"90"|"365";cohort:"all"|"external"|"internal";surface:FeedbackSurface|""};
export function FeedbackFilters({filter}:{filter:FeedbackFilter}){
 const router=useRouter();
 const show=(change:Partial<FeedbackFilter>)=>{const next={...filter,...change};router.push(`/admin?${new URLSearchParams({tab:"feedback",period:next.period,cohort:next.cohort,...(next.surface?{surface:next.surface}:{})})}`);};
 return <div className="flex min-w-0 flex-wrap items-center gap-1">
  <SelectMenu quiet label="Dates" value={filter.period} onChange={period=>show({period})} options={[{value:"7",label:"7 days"},{value:"30",label:"30 days"},{value:"90",label:"90 days"},{value:"365",label:"1 year"}]}/>
  <SelectMenu quiet label="Accounts" value={filter.cohort} onChange={cohort=>show({cohort})} options={[{value:"all",label:"All accounts"},{value:"external",label:"Without internal"},{value:"internal",label:"Internal only"}]}/>
  <SelectMenu quiet label="About" value={filter.surface} onChange={surface=>show({surface})} options={[{value:"",label:"Everything"},...feedbackSurfaces.map(value=>({value,label:feedbackAbout[value]}))]}/>
 </div>;
}
