"use client";
import { useRouter } from "next/navigation";
import { FolderOpen } from "lucide-react";
import { SelectMenu } from "@/app/components/select-menu";
import { reviewHref, type ReviewQuery } from "@/lib/personal-review";
export function ReviewProjectFilter({query,projects}:{query:ReviewQuery;projects:readonly {slug:string;title:string}[]}){
 const router=useRouter();return <SelectMenu label="Review project" icon={<FolderOpen aria-hidden="true" className="size-4 shrink-0"/>} value={query.project??""} options={[{value:"",label:"All projects"},...projects.map(p=>({value:p.slug,label:p.title}))]} onChange={value=>router.push(reviewHref({mode:query.mode,project:value||undefined}))}/>;
}
