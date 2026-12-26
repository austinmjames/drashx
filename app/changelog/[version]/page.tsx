import Link from "next/link";
import { notFound } from "next/navigation";
import { publicReleases } from "@/data/public-releases";
import { publicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { InformationPageHeading,informationLinkClass } from "@/app/components/information-page-heading";
type Props={params:Promise<{version:string}>};
export function generateStaticParams(){return publicReleases.map(r=>({version:r.version}));}
export async function generateMetadata({params}:Props){
 const {version}=await params,entry=publicReleases.find(r=>r.version===version);
 if(!entry)return unavailablePublicMetadata("Release unavailable · DrashX");
 const path="/changelog/"+entry.version;
 return {...publicMetadata(entry.title,entry.summary,path,path+"/card.png",entry.title+" · "+entry.displayDate),robots:{index:false,follow:true}};
}
export default async function Page({params}:Props){
 const {version}=await params,entry=publicReleases.find(r=>r.version===version);
 if(!entry)notFound();
 return <main id="main" className="mx-auto grid w-full min-w-0 max-w-3xl flex-1 content-start gap-5 px-4 py-5 sm:px-6 sm:py-8">
  <InformationPageHeading title={entry.title} back={{href:"/changelog",label:"All releases"}}><time dateTime={"publishedAt" in entry?entry.publishedAt:entry.date}>{entry.displayDate}</time></InformationPageHeading>
  <p>{entry.summary}</p><ul className="ms-5 list-disc space-y-2 leading-relaxed text-fg-secondary">{entry.highlights.map(h=><li key={h}>{h}</li>)}</ul>
  <Link className={informationLinkClass} href="/changelog">See all releases</Link>
 </main>;
}
