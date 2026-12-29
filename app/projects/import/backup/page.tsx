import {Suspense} from "react";
import {notFound,redirect} from "next/navigation";
import {currentUser} from "@/lib/supabase/server";
import {pageFrame} from "@/app/components/page-frame";
import {PageHeader} from "@/app/components/page-header";
import {ProjectLoading} from "@/app/components/project-loading";
import {RestoreBackupForm} from "./restore-form";

export default function RestoreBackupPage(){
  return <Suspense fallback={<ProjectLoading view="list"/>}><AuthorizedBackup/></Suspense>;
}
async function AuthorizedBackup(){
  if(process.env.DRASHX_PROJECT_BACKUP_ENABLED!=="1")notFound();
  const {supabase,user}=await currentUser();
  if(!supabase||!user)redirect("/login?next=/projects/import/backup");
  if((await supabase.rpc("project_backup_available")).data!==true)notFound();
  return <main className={pageFrame()}>
    <PageHeader title="Restore a backup" back={{href:"/projects",label:"Back to projects"}}/>
    <RestoreBackupForm/>
  </main>
}
