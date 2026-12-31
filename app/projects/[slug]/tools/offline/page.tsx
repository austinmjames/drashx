import {Suspense} from "react";
import {notFound} from "next/navigation";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {ProjectLoading} from "@/app/components/project-loading";
import {StatusNotice} from "@/app/components/status-notice";
import {loadAccountShell} from "@/lib/account-shell";
import {displayExportBook} from "@/lib/export-book-picker";
import {offlineEditsEnabled} from "@/lib/offline-edits-feature";
import {loadExportProject} from "@/lib/project-export-data";
import {loadImportPro} from "@/lib/project-import-pro";
import {findCatalogBook} from "@/lib/scripture";
import {currentUser} from "@/lib/supabase/server";
import {requireProjectTools} from "../access";
import {OfflineEdits} from "./offline-edits";

export const metadata={title:"Offline edits · DrashX",robots:{index:false,follow:false}};
type Props={params:Promise<{slug:string}>};
export default function Page({params}:Props){return <Suspense fallback={<ProjectLoading view="detail"/>}><Content params={params}/></Suspense>;}
async function Content({params}:Props){
 const {slug}=await params;await requireProjectTools(slug);
 if(!offlineEditsEnabled())notFound();
 const {supabase,project}=await requireProjectTools(slug),base=`/projects/${encodeURIComponent(slug)}`;
 const [{user},pro,access,account]=await Promise.all([currentUser(),loadImportPro(supabase,project.id),loadExportProject(slug),loadAccountShell()]);
 if(!user||access.kind!=="ok")notFound();
 const books=access.books.filter(book=>["tanakh","nt"].includes(findCatalogBook(book.slug)?.work??"")).map(book=>({slug:book.slug,title:displayExportBook(book,account.readerNaming),chapters:book.chapterCount}));
 return <main className={pageFrame()}><PageHeader title="Offline edits" back={{href:`${base}/tools`,label:"Back to project tools"}}/>
  {pro===null?<StatusNotice tone="error" retry>Your access to offline edits could not be checked.</StatusNotice>
   :<OfflineEdits pro={pro} key={user.id} accountId={user.id} projectId={project.id} projectTitle={project.title} path={`${base}/tools/offline/sync`} books={books}/>}
 </main>;
}
