"use client";

import { ArrowRight, FolderPlus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useId, useState, useTransition } from "react";
import { inviteProfileToProject } from "@/app/actions/profile-invite";
import { AddAction, actionButtonClass } from "@/app/components/action-button";
import { showActionToast } from "@/app/components/action-toast";
import { ButtonProgress } from "@/app/components/button-progress";
import { ModalDialog } from "@/app/components/modal-dialog";
import { SelectMenu } from "@/app/components/select-menu";
import { StatusLine } from "@/app/components/status-line";
import { AccessFields } from "@/app/projects/[slug]/access-fields";
import type { InviteProject } from "@/lib/project-invitations";

/** For an owner looking at someone else's public profile. Nobody joins until they accept. */
export function InviteToProject({handle,projects}:{handle:string;projects:InviteProject[]}){
  const router=useRouter(),form=useId();
  const [open,setOpen]=useState(false),[project,setProject]=useState(projects[0].slug),[error,setError]=useState(""),[pending,start]=useTransition();
  const chosen=projects.some(item=>item.slug===project)?project:projects[0].slug;
  function send(data:FormData){
    if(pending)return;
    setError("");
    start(async()=>{
      try{
        const result=await inviteProfileToProject(handle,data);
        if(!result.ok){setError(result.error);return;}
        setOpen(false);showActionToast("Invitation requested.");router.refresh();
      }catch{setError("The invitation could not be sent. Try again.");}
    });
  }
  return <>
    <AddAction icon={FolderPlus} iconOnly variant="quiet" label="Invite to project" onClick={()=>{setError("");setOpen(true);}}/>
    {open&&<ModalDialog sheet title={`Invite @${handle}`} closeLabel="Close" busy={pending} onClose={()=>setOpen(false)}
      footer={<button type="submit" form={form} aria-disabled={pending||undefined} aria-busy={pending||undefined} className={actionButtonClass("primary")}><ButtonProgress pending={pending}><ArrowRight className="size-4 rtl:rotate-180" aria-hidden="true"/>Send invite</ButtonProgress></button>}>
      <form id={form} onSubmit={event=>{event.preventDefault();send(new FormData(event.currentTarget));}} className="grid min-w-0 gap-3 pb-2">
        <div className="grid gap-1"><span aria-hidden="true" className="text-sm font-medium">Project</span>
          <SelectMenu name="project" label="Project" fullWidth oneLine value={chosen} options={projects.map(item=>({value:item.slug,label:item.title}))} onChange={setProject}/></div>
        <AccessFields granularAccess/>
        {error&&<StatusLine error>{error}</StatusLine>}
      </form>
    </ModalDialog>}
  </>;
}
