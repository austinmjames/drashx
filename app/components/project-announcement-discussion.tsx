"use client";
import { ButtonProgress } from "@/app/components/button-progress";
import { StatusLine } from "@/app/components/status-line";
import {useEffect,useId,useRef,useState,useTransition} from "react";
import {Check,ChevronDown,MessageCircle,Pencil,Reply,ThumbsUp,Trash2,X} from "lucide-react";
import {CommunityIntentButton} from "./community-intent-button";
import {useSearchParams} from "next/navigation";
import {readAnnouncementComments,setAnnouncementLike,writeAnnouncementComment} from "@/app/actions/project-announcement-discussion";
import {discussionBody,discussionUuid,orderDiscussionComments,type AnnouncementComment,type DiscussionSummary,type DiscussionPage} from "@/lib/project-announcement-discussion";
import {accountControlClass,accountSecondaryButtonClass} from "./account-fields";
import {IdentityCardTrigger} from "./identity-card-provider";
import {Skeleton} from "./skeleton";
import {useActionConfirmation} from "./action-confirmation";
const action="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-2 text-sm text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
const smallAction="grid size-11 shrink-0 place-items-center rounded-full text-fg-secondary hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50";
export function ProjectAnnouncementDiscussion({publicId,announcementId,initial,signedIn}:{publicId:string;announcementId:string;initial:DiscussionSummary;signedIn:boolean}){
 const params=useSearchParams(),deepLink=params?.get("discussion")===announcementId;
 const id=useId(),[summary,setSummary]=useState(initial),[open,setOpen]=useState(deepLink),[comments,setComments]=useState<AnnouncementComment[]|null>(null),[more,setMore]=useState(false),[pending,start]=useTransition(),[error,setError]=useState(""),[draft,setDraft]=useState(""),[editing,setEditing]=useState<AnnouncementComment|null>(null),[editDraft,setEditDraft]=useState("");
 const initialReply=params?.get("reply"),[replyTo,setReplyTo]=useState<string|null>(discussionUuid(initialReply)&&deepLink?initialReply:null);
 const composer=useRef<HTMLTextAreaElement>(null),focusRequested=useRef(false);
 const newId=useRef<string|null>(null),loaded=useRef(false),{confirm,confirmationDialog}=useActionConfirmation();
 const operationLock=useRef(false),[operation,setOperation]=useState("");
 function begin(label:string){if(operationLock.current||pending)return false;operationLock.current=true;setOperation(label);return true;}
 function finish(){operationLock.current=false;setOperation("");}
 useEffect(()=>{if(deepLink&&params?.get("compose")==="1"&&summary.canInteract&&!focusRequested.current&&composer.current){focusRequested.current=true;composer.current.focus({preventScroll:true});}},[deepLink,params,summary.canInteract,open]);
 function receive(page:DiscussionPage,append=false){
  const rows=page.comments.slice(0,15);
  setComments(old=>append?[...(old??[]),...rows.filter(c=>!(old??[]).some(x=>x.id===c.id))]:rows);
  setMore(page.comments.length>15);setSummary(page.summary);loaded.current=true;
 }
 // Fetch only an explicitly deep-linked discussion, not every earlier post.
 useEffect(()=>{
  if(!deepLink)return;
  if(loaded.current){void Promise.resolve().then(()=>setOpen(true));return;}
  let canceled=false;
  void readAnnouncementComments(publicId,announcementId).then(page=>{
   if(canceled)return;setOpen(true);
   if(!page){setError("Comments could not be loaded. Try again.");return;}
   setComments(page.comments.slice(0,15));setMore(page.comments.length>15);setSummary(page.summary);loaded.current=true;
  }).catch(()=>{if(!canceled)setError("Comments could not be loaded. Try again.");});
  return()=>{canceled=true;};
 },[deepLink,publicId,announcementId]);
 function load(append=false){
  if(!begin(append?"Loading earlier comments…":"Loading comments…"))return;
  const last=append?comments?.at(-1):null;
  setError("");start(async()=>{try{const page=await readAnnouncementComments(publicId,announcementId,last?.createdAt??null,last?.id??null);if(page)receive(page,append);else setError("Comments could not be loaded. Try again.");}catch{setError("Comments could not be loaded. Try again.");}finally{finish();}});
 }
 function toggle(){if(operationLock.current)return;setOpen(!open);if(!open&&!loaded.current)load();}
 function like(){
  if(!begin(summary.liked?"Removing like…":"Adding like…"))return;
  const before=summary;setError("");setSummary({...before,liked:!before.liked,likeCount:Math.max(0,before.likeCount+(before.liked?-1:1))});
  start(async()=>{try{const result=await setAnnouncementLike(publicId,announcementId,!before.liked);if(result)setSummary(result);else{setSummary(before);setError("Could not update your like. Try again.");}}catch{setSummary(before);setError("Could not update your like. Try again.");}finally{finish();}});
 }
 function post(mode:"create"|"edit"|"delete",comment?:AnnouncementComment){
  if(pending||operationLock.current)return;
  const body=mode==="create"?draft:mode==="edit"?editDraft:"";
  if(mode!=="delete"&&!discussionBody(body))return;
  if(!begin(mode==="delete"?"Removing comment…":mode==="edit"?"Saving comment…":replyTo?"Posting reply…":"Posting comment…"))return;
  if(mode==="create"&&!newId.current)newId.current=crypto.randomUUID();
  const target=mode==="create"?newId.current!:comment!.id;
  setError("");start(async()=>{
   try{
    const success=await writeAnnouncementComment(publicId,announcementId,target,comment?.revision??0,mode,body,mode!=="delete",mode==="create"?replyTo:null);
    if(!success){setError("Could not save this comment. It may have changed, or posting may be limited. Try again.");return;}
    if(mode==="create"){setDraft("");setReplyTo(null);newId.current=null;}if(mode==="edit")setEditing(null);
    const page=await readAnnouncementComments(publicId,announcementId);
    if(page)receive(page);else{loaded.current=false;setError("Comment saved. Refresh to see the latest discussion.");}
   }catch{setError("Could not save this comment. Try again.");}finally{finish();}
  });
 }
 return <div className="grid min-w-0 gap-1" data-announcement-discussion={announcementId}>
   <div className="flex flex-wrap items-center gap-1">
    {summary.canInteract?<button type="button" className={action+(summary.liked?" bg-md-secondary-container text-md-on-secondary-container":"")} aria-label={(summary.liked?"Unlike announcement":"Like announcement")+", "+summary.likeCount+" likes"} aria-pressed={summary.liked} aria-busy={operation==="Adding like…"||operation==="Removing like…"||undefined} disabled={pending||!!operation} onClick={like}><ThumbsUp className="size-4" aria-hidden="true"/><span>{summary.likeCount}</span></button>:!signedIn?<CommunityIntentButton publicId={publicId} action="like" post={announcementId} className={action} label={"Like announcement, "+summary.likeCount+" likes"}><ThumbsUp className="size-4" aria-hidden="true"/>{summary.likeCount}</CommunityIntentButton>:<span className="inline-flex min-h-11 items-center gap-1.5 px-2 text-sm text-fg-secondary"><ThumbsUp className="size-4" aria-hidden="true"/>{summary.likeCount}<span className="sr-only"> likes</span></span>}
    <button type="button" className={action} aria-expanded={open} aria-controls={id} disabled={pending||!!operation} onClick={toggle}><MessageCircle className="size-4" aria-hidden="true"/>{summary.commentCount} {summary.commentCount===1?"comment":"comments"}<ChevronDown className={"size-4 "+(open?"rotate-180":"")} aria-hidden="true"/></button>
    {!signedIn&&!open&&<CommunityIntentButton publicId={publicId} action="comment" post={announcementId} className={action+" text-md-primary"}>Comment</CommunityIntentButton>}
   </div>
   <p role="status" aria-live="polite" className="sr-only">{operation}</p>
   {(error||deepLink&&params?.get("interaction")==="failed")&&<StatusLine error>{error||"Your action could not be completed. Try again."}</StatusLine>}
   {open&&<div id={id} role="region" aria-label="Announcement discussion" className="grid min-w-0 gap-2 border-t border-border-subtle pt-2">
    {comments===null&&!error?<div aria-busy="true" role="status" className="grid gap-1"><Skeleton className="h-4 w-32"/><Skeleton className="h-10 w-full"/><span className="sr-only">Loading comments</span></div>:comments===null?<button type="button" className={action+" justify-self-start"} disabled={pending||!!operation} onClick={()=>load()}>Retry loading comments</button>:!comments.length?<p className="text-xs text-fg-secondary">No comments yet.</p>:<ul aria-label="Announcement comments" className="grid min-w-0 divide-y divide-border-subtle">
     {orderDiscussionComments(comments).map(c=><li key={c.id} className={"grid min-w-0 gap-1 py-2 "+(c.depth?"border-s border-border-subtle ps-2 ms-2":"")}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-1">
       <span className="min-w-0 text-sm font-medium wrap-anywhere"><IdentityCardTrigger username={c.handle} fallbackHref={c.handle?"/people/"+c.handle:undefined} inline>{c.isMine?"You":c.name}</IdentityCardTrigger></span>
       {c.contributor&&<span className="rounded-md bg-md-secondary-container px-1.5 py-0.5 text-[11px] font-medium text-md-on-secondary-container">Project Contributor</span>}
       <time dateTime={c.createdAt} className="text-xs text-fg-secondary">{new Intl.DateTimeFormat("en",{dateStyle:"medium",timeZone:"UTC"}).format(new Date(c.createdAt))}</time>
       {editing?.id!==c.id&&(c.canEdit||c.canDelete||c.depth<3&&(summary.canInteract||!signedIn))&&<div className="ms-auto flex shrink-0 items-center gap-0">
        {c.depth<3&&(summary.canInteract?<button type="button" className={smallAction} aria-label={"Reply to "+c.name} disabled={pending} onClick={()=>{setReplyTo(c.id);newId.current=null;composer.current?.focus();}}><Reply size={16} aria-hidden="true"/></button>:!signedIn?<CommunityIntentButton publicId={publicId} action="reply" post={announcementId} parent={c.id} className={smallAction} label={"Reply to "+c.name}><Reply size={16} aria-hidden="true"/></CommunityIntentButton>:null)}
        {c.canEdit&&<button type="button" className={smallAction} aria-label="Edit comment" disabled={pending} onClick={()=>{setEditing(c);setEditDraft(c.body);setError("");}}><Pencil size={16} aria-hidden="true"/></button>}
        {c.canDelete&&<button type="button" className={smallAction} aria-label={c.isMine?"Delete your comment":"Remove comment"} disabled={pending} onClick={async e=>{if(await confirm({title:c.isMine?"Delete your public comment?":"Remove public comment?",description:"This comment will no longer be visible in the announcement or notification center.",action:"Remove comment",destructive:true},e.currentTarget))post("delete",c);}}><Trash2 size={16} aria-hidden="true"/></button>}
       </div>}
      </div>
      {editing?.id===c.id?<form className="grid min-w-0 gap-1" onSubmit={e=>{e.preventDefault();post("edit",c);}}>
       <label className="grid gap-1 text-xs font-medium">Edit public comment<textarea aria-label="Edit public comment" className={accountControlClass+" min-h-20 py-2"} dir="auto" value={editDraft} disabled={operation==="Saving comment…"} maxLength={2000} rows={3} onChange={e=>setEditDraft(e.target.value)} required/></label>
       <p className="text-xs text-fg-secondary">Your changes will be visible publicly.</p>
       <div className="flex justify-end gap-1"><button type="button" aria-label="Cancel comment edit" className={smallAction} onClick={()=>setEditing(null)} disabled={pending}><X size={16} aria-hidden="true"/></button><button type="submit" className={action+" text-md-primary"} disabled={pending||!discussionBody(editDraft)}><ButtonProgress pending={operation==="Saving comment…"}><Check size={16} aria-hidden="true"/> Save edit</ButtonProgress></button></div>
      </form>:<>
       {c.replyToName&&<p className="text-xs text-fg-secondary">Reply to {c.replyToName}</p>}<p dir="auto" className="whitespace-pre-wrap wrap-anywhere text-sm leading-relaxed">{c.body}</p>

      </>}
     </li>)}
    </ul>}
    {more&&<button type="button" className={action+" justify-self-start"} disabled={pending} onClick={()=>load(true)}>Older comments <ChevronDown size={16} aria-hidden="true"/></button>}
    {summary.canInteract?<form className="grid min-w-0 gap-2" onSubmit={e=>{e.preventDefault();post("create");}}>
      {replyTo&&<div className="flex items-center justify-between gap-1 text-xs text-fg-secondary">Reply to {comments?.find(c=>c.id===replyTo)?.name??"comment"}<button type="button" className={smallAction} aria-label="Cancel reply" disabled={pending||!!operation} onClick={()=>{setReplyTo(null);newId.current=null;}}><X size={16}/></button></div>}<label className="grid gap-1 text-sm font-medium">{replyTo?"Write a public reply":"Write a public comment"}<textarea ref={composer} aria-label={replyTo?"Write a public reply":"Write a public comment"} className={accountControlClass+" min-h-20 py-2"} dir="auto" rows={3} maxLength={2000} required value={draft} disabled={operation==="Posting comment…"||operation==="Posting reply…"} onChange={e=>{setDraft(e.target.value);newId.current=null;}}/></label>
      <p className="text-xs text-fg-secondary">Posting makes this comment public. Your approved public profile name is shown, otherwise “Reader”. Current project members receive a Project Contributor badge.</p>
      <button type="submit" className={accountSecondaryButtonClass+" justify-self-end"} aria-busy={pending||undefined} disabled={pending||!discussionBody(draft)}><ButtonProgress pending={operation==="Posting reply…"||operation==="Posting comment…"}>{replyTo?"Post reply":"Post comment"}</ButtonProgress></button>
    </form>:!signedIn?<CommunityIntentButton publicId={publicId} action="comment" post={announcementId} className={action+" justify-self-start text-md-primary"}>Sign in to comment</CommunityIntentButton>:null}
   </div>}
   {confirmationDialog}
 </div>;
}
