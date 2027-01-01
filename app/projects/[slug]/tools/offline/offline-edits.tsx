"use client";
import {CloudCheck,CloudUpload,Download,Lock,Pencil,Plus,RefreshCw,Trash2} from "lucide-react";
import {useEffect,useEffectEvent,useRef,useState} from "react";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {actionButtonClass} from "@/app/components/action-button";
import {showActionToast} from "@/app/components/action-toast";
import {ButtonProgress} from "@/app/components/button-progress";
import {ProOnly} from "@/app/components/pro-only";
import {SelectMenu} from "@/app/components/select-menu";
import {Skeleton} from "@/app/components/skeleton";
import {StatusNotice} from "@/app/components/status-notice";
import type {OfflineChapter,OfflineVerse} from "@/lib/offline-edit-chapter";
import {offlineTargetKey,type OfflineEdit,type OfflineOutbox} from "@/lib/offline-edit-outbox";
import type {OfflineSnapshot} from "@/lib/offline-edit-rpc";
import {OfflineEditSession,OFFLINE_DEVICE_PROJECTS,type DeviceState,type SyncReply,type SyncResult} from "@/lib/offline-edit-session";
import type {PickerBook} from "../passage-picker";
import {EnableDevice,UnlockDevice} from "./device-forms";
import {draftChanged,draftFrom,draftPayload,EditDialog,type Draft} from "./edit-dialog";
import {contentOf,plainText,ReviewDialog,type Latest} from "./review-dialog";

const PAUSE=30*60_000;
type Reply=SyncReply&{places?:Record<string,string>;chapter?:OfflineChapter;denied?:true;snapshot?:OfflineSnapshot};
type Chapters=Record<string,OfflineChapter>;
const saves:Record<string,string>={busy:"This edit is being sent. Try again in a moment.",quota:"Too many edits are waiting on this device. Go online to send them first.",locked:"Offline edits were locked. Copy your text, then unlock.",storage:"This device could not save it. Your text is still here. Copy it, or try again."};
const states:Record<OfflineEdit["state"],string>={queued:"Waiting",inflight:"Sending",conflict:"Changed in the project",blocked:"Needs a check"};

/** Writing for one project while there is no connection (AUS-272). The page has to stay open offline;
 * waiting edits are kept encrypted on the device and sent only after the server says who is signed in. */
export function OfflineEdits({pro,accountId,projectId,projectTitle,path,books}:{pro:boolean;accountId:string;projectId:number;projectTitle:string;path:string;books:PickerBook[]}){
 const [box,setBox]=useState<OfflineOutbox|null>(null),[session]=useState(()=>new OfflineEditSession({accountId,projectId},setBox));
 const [device,setDevice]=useState<Exclude<DeviceState,"open">|null>(null),[notice,setNotice]=useState(""),[syncing,setSyncing]=useState(false);
 const [chapters,setChapters]=useState<Chapters>({}),[places,setPlaces]=useState<Record<string,string>>({}),[book,setBook]=useState(books[0]?.slug??""),[chapter,setChapter]=useState("1"),[loading,setLoading]=useState(false),[chapterProblem,setChapterProblem]=useState("");
 const chapterState=useRef<Chapters>({}),loadVersions=useRef(new Map<string,number>()),loadSequence=useRef(0),loadingKey=useRef<string|null>(null);
 const syncTask=useRef<Promise<SyncResult>|null>(null);
 const [draft,setDraft]=useState<Draft|null>(null),[saving,setSaving]=useState(false),[problem,setProblem]=useState(""),[review,setReview]=useState<{edit:OfflineEdit;latest:Latest}|null>(null);
 const {confirm,confirmationDialog}=useActionConfirmation(),dirty=!!draft&&draftChanged(draft),here=`${book}/${chapter}`,shown=chapters[here];

 async function send(body:Record<string,unknown>):Promise<Reply|null>{
  try{const response=await fetch(path,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({...body,accountId,projectId}),cache:"no-store"});return response.ok?await response.json() as Reply:null;}catch{return null;}
 }
 const same=(reply:Reply)=>reply.accountId===accountId&&reply.projectId===projectId;
 function replaceChapters(next:Chapters){chapterState.current=next;setChapters(next);}
 function forget(){loadVersions.current.clear();loadingKey.current=null;setLoading(false);replaceChapters({});setPlaces({});setDraft(null);setReview(null);setProblem("");}
 function lock(){session.lock();forget();}
 function stranger(){lock();setNotice("Another account is signed in, or you are signed out. Waiting edits are locked and were not sent.");}
 /** Only the newest request for this chapter may update its authorized
  * revision. A failed post-sync refresh invalidates the old editable snapshot. */
 async function load(key:string,quiet=false):Promise<boolean>{
  const [slug,number]=key.split("/"),version=++loadSequence.current;
  loadVersions.current.set(key,version);
  if(!quiet){loadingKey.current=key;setLoading(true);setChapterProblem("");}
  const reply=await send({action:"chapter",book:slug,chapter:Number(number)});
  if(loadVersions.current.get(key)!==version||!session.outbox)return false;
  if(loadingKey.current===key){loadingKey.current=null;setLoading(false);}
  if(reply&&!same(reply)){stranger();return false;}
  if(reply?.chapter){
   const found=reply.chapter;
   replaceChapters({...chapterState.current,[key]:found});
   setPlaces(now=>({...now,...Object.fromEntries(found.verses.map(verse=>[verse.id,`${found.place}:${verse.label}`]))}));
   return true;
  }
  if(quiet){
   const next={...chapterState.current};delete next[key];replaceChapters(next);
  }else setChapterProblem(reply?.denied?"Offline edits need a private project where you can add and edit notes.":navigator.onLine?"This chapter could not be loaded. Try again.":"You are offline. Only chapters you opened while online can be used.");
  return false;
 }
 /** A settled write is not ready for another edit until any loaded chapter
  * carrying its previous revision has been refreshed. Coalesce the whole
  * UI operation (including reload), not just the outbox RPC promise. */
 function sync():Promise<SyncResult>{
  if(syncTask.current)return syncTask.current;
  if(!session.outbox)return Promise.resolve("locked");
  const before=session.outbox.operations.slice(),changed=new Set<number>();
  setSyncing(true);
  const task=(async()=>{
   const result=await session.sync(send,receipt=>changed.add(receipt.target.verseId));
   if(result==="account"){stranger();return result;}
   if(!session.outbox)return result;
   const left=session.outbox.operations;
   for(const edit of before)if(!left.some(current=>current.operationId===edit.operationId))changed.add(edit.target.verseId);
   let refreshFailed=false;
   const affected=Object.entries(chapterState.current).filter(([,found])=>found.verses.some(verse=>changed.has(verse.id))).map(([key])=>key);
   // A user-started chapter request may also have read before that commit.
   if(changed.size&&loadingKey.current)affected.push(loadingKey.current);
   for(const key of new Set(affected))if(!await load(key,true)){refreshFailed=true;if(!session.outbox)return result;}
   setNotice(result==="unsure"?"The last edit could not be confirmed. It is still on this device and will be checked again, not added twice.":refreshFailed?"A saved edit’s chapter could not be refreshed. Reopen it while online before editing it again.":"");
   const unnamed=left.map(edit=>edit.target.verseId).filter(id=>!places[id]);
   if(result!=="offline"&&unnamed.length){const reply=await send({action:"check",verses:unnamed});if(reply&&same(reply)&&reply.places)setPlaces(now=>({...reply.places,...now}));}
   return result;
  })().finally(()=>{if(syncTask.current===task){syncTask.current=null;setSyncing(false);}});
  syncTask.current=task;return task;
 }
 async function save():Promise<boolean>{
  if(!draft||saving)return false;
  const words=draftPayload(draft);if("problem" in words){setProblem(words.problem);return false;}
  if(!draftChanged(draft)){setDraft(null);return true;}
  setSaving(true);setProblem("");const kept=await session.save({target:draft.target,baseRevision:draft.baseRevision,payload:words.payload});setSaving(false);
  if(!kept.ok){setProblem(saves[kept.reason]??saves.storage);return false;}
  setDraft(null);return true;
 }
 async function pause(){
  // Text being written is stored first. If that fails, the page stays open rather than losing it.
  if(!session.outbox||saving||dirty&&!await save())return;
  await session.rest({chapters,places});forget();setNotice("Locked after 30 minutes without use.");
 }
 async function close(){
  if(dirty&&!await confirm({title:"Discard this text?",description:"It has not been saved on this device.",action:"Discard",destructive:true}))return;
  setDraft(null);setProblem("");
 }
 async function remove(){
  const count=box?.operations.length;
  if(!await confirm({title:"Remove offline edits from this device?",description:count===0?"No edits are waiting. You can turn this on again later.":`${count?`${count===1?"1 waiting edit":`${count} waiting edits`}`:"Any edits still waiting"} will be deleted and cannot be recovered. Notes already in the project stay.`,action:"Remove",destructive:true}))return;
  if(await session.remove()){forget();setNotice("");setDevice("off");}else setNotice("It could not be removed. It may have changed in another tab. Try again.");
 }
 async function look(edit:OfflineEdit){
  setProblem("");setReview({edit,latest:null});
  const reply=await send({action:"snapshot",target:edit.target});if(reply&&!same(reply)){stranger();return;}
  setReview(now=>now?.edit.operationId===edit.operationId?{edit,latest:reply?.snapshot??(reply?.denied?"refused":"failed")}:now);
 }
 async function settle(work:()=>ReturnType<OfflineEditSession["discard"]>){
  setSaving(true);const result=await work();setSaving(false);
  if(!result.ok){setProblem(saves[result.reason]??"This changed in another tab. Close it and look again.");return;}
  setReview(null);void sync();
 }
 async function discard(edit:OfflineEdit){
  if(!await confirm({title:"Discard this edit?",description:"It has not been added to the project and cannot be recovered.",action:"Discard",destructive:true}))return;
  if(!(await session.discard(edit.operationId)).ok)setNotice("It could not be discarded. It may already have been sent.");
 }
 function download(){
  const text=(box?.operations??[]).map(edit=>`${places[edit.target.verseId]??`Verse ${edit.target.verseId}`}\n${plainText(contentOf(edit))}`).join("\n\n---\n\n");
  const url=URL.createObjectURL(new Blob([text],{type:"text/plain;charset=utf-8"})),link=document.createElement("a");link.href=url;link.download="drashx-waiting-edits.txt";link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
 }
 const online=useEffectEvent(()=>void sync()),again=useEffectEvent(()=>{if(!syncing&&!session.outbox?.operations.some(edit=>edit.state==="blocked")&&session.outbox?.operations.some(edit=>edit.state!=="conflict"))void sync();}),
  idle=useEffectEvent(()=>void pause()),leave=useEffectEvent(()=>lock());
 const seen=useEffectEvent(async()=>{if(document.visibilityState!=="visible"||!session.outbox)return;const reply=await send({action:"check"});if(reply&&!same(reply))stranger();});
 useEffect(()=>{
  let live=true;void session.state().then(state=>{if(live)setDevice(state==="open"?"locked":state);});
  const back=()=>online(),away=()=>leave(),look=()=>void seen();
  addEventListener("online",back);addEventListener("pagehide",away);document.addEventListener("visibilitychange",look);
  return()=>{live=false;removeEventListener("online",back);removeEventListener("pagehide",away);document.removeEventListener("visibilitychange",look);session.lock();};
 },[session]);
 const open=!!box;
 useEffect(()=>{
  if(!open)return;
  // Browsers do not always say when the connection returns, so waiting edits are also tried once a minute.
  let last=Date.now();const retry=setInterval(()=>again(),60_000);const used=()=>{last=Date.now();},watch=setInterval(()=>{if(Date.now()-last>=PAUSE){last=Date.now();idle();}},15_000);
  for(const name of ["pointerdown","keydown"])addEventListener(name,used,{passive:true});
  return()=>{clearInterval(watch);clearInterval(retry);for(const name of ["pointerdown","keydown"])removeEventListener(name,used);};
 },[open]);
 useEffect(()=>{
  if(!dirty)return;const stay=(event:BeforeUnloadEvent)=>event.preventDefault();
  addEventListener("beforeunload",stay);return()=>removeEventListener("beforeunload",stay);
 },[dirty]);

 const said=notice&&<StatusNotice tone="warning">{notice}</StatusNotice>;
 if(!device)return <Skeleton className="h-64 rounded-2xl"/>;
 if(!box){
  if(device==="off"&&!pro)return <ProOnly>Pro lets you keep writing notes when you have no connection.</ProOnly>;
  if(device==="off")return <div className="grid gap-4">{said}<EnableDevice onEnable={async phrase=>{
   const result=await session.enable(phrase);if(result==="open"){setDevice("locked");setNotice("");return "";}
   return result==="full"?`There is not enough room on this device, or it already keeps edits for ${OFFLINE_DEVICE_PROJECTS} projects.`:"This browser cannot keep edits. Private windows often block it.";}}/></div>;
  if(device==="locked")return <div className="grid gap-4">{said}<UnlockDevice onRemove={()=>void remove()} onUnlock={async phrase=>{
   const result=await session.unlock(phrase);if(result!=="open")return result==="wrong"?"That passphrase did not open the edits for this account and project.":"The saved edits could not be read. Try again.";
   const kept=await session.recall() as {chapters:Chapters;places:Record<string,string>}|null;if(kept){replaceChapters(kept.chapters);setPlaces(kept.places);}
   setNotice("");void sync();return "";}}/>{confirmationDialog}</div>;
  return <div className="grid justify-items-start gap-3"><StatusNotice tone="error">{device==="gone"?"The edits kept on this device are gone. The browser or someone using it cleared them.":device==="corrupt"?"The edits kept on this device are damaged and cannot be opened.":"This browser cannot open saved edits right now. Close other DrashX tabs and reload."}</StatusNotice>
   {device!=="unavailable"&&<button type="button" className={actionButtonClass("tonal")} onClick={()=>void remove()}>Start again</button>}{confirmationDialog}</div>;
 }
 const waiting=new Map(box.operations.map(edit=>[offlineTargetKey(edit.target),edit])),count=box.operations.length,stuck=box.operations.filter(edit=>edit.state==="conflict"||edit.state==="blocked").length;
 const edit=(place:string,snapshot:Pick<OfflineSnapshot,"target"|"baseRevision"|"content">)=>{if(syncTask.current||loading)return;setProblem("");setDraft(draftFrom(snapshot.target,snapshot.baseRevision,place,snapshot.content));};
 const editWaiting=(item:OfflineEdit)=>edit(places[item.target.verseId]??"Waiting edit",{target:item.target,baseRevision:item.baseRevision,content:contentOf(item)});
 const verseRow=(found:OfflineChapter,verse:OfflineVerse)=>{
  const place=`${found.place}:${verse.label}`,mine=found.snapshots.filter(item=>item.target.verseId===verse.id),fresh=mine.find(item=>item.target.draftId&&!waiting.has(offlineTargetKey(item.target))),translation=mine.find(item=>item.target.kind==="translation"),changed=translation&&waiting.get(offlineTargetKey(translation.target));
  const written=[...mine.filter(item=>item.target.entryId!==null).map(item=>({key:offlineTargetKey(item.target),content:item.content!,item,edit:waiting.get(offlineTargetKey(item.target))})),
   ...box.operations.filter(item=>item.target.draftId&&item.target.verseId===verse.id).map(item=>({key:offlineTargetKey(item.target),content:contentOf(item),item:null,edit:item}))];
  return <li key={verse.id} className="grid min-w-0 gap-2 py-4">
   <div className="flex min-w-0 items-start gap-1"><div className="grid min-w-0 flex-1 gap-1"><p className="text-[13px] text-fg-secondary tabular-nums">{verse.label}</p>
     {/[\u0590-\u05FF]/u.test(verse.original)?<p lang="he" dir="rtl" className="font-hebrew text-xl leading-loose">{verse.original}</p>:verse.original&&<p lang="grc" dir="ltr" className="font-greek text-lg leading-relaxed">{verse.original}</p>}
     <p dir="auto" className="wrap-anywhere">{changed?contentOf(changed).body.replace(/\{\{fn:(\d+)\}\}/g,"{$1}"):verse.english.replace(/\{\{fn:(\d+)\}\}/g,"{$1}")}</p></div>
    {translation&&(!changed||changed.state==="queued")&&<button type="button" disabled={syncing||loading} title="Edit translation" aria-label={`Edit translation of ${place}`} className={actionButtonClass("quiet",true)} onClick={()=>changed?editWaiting(changed):edit(place,translation)}><Pencil aria-hidden="true" className="size-5"/></button>}
    {fresh&&<button type="button" disabled={syncing||loading} title="Add note" aria-label={`Add note on ${place}`} className={actionButtonClass("quiet",true)} onClick={()=>edit(place,fresh)}><Plus aria-hidden="true" className="size-5"/></button>}</div>
   {written.map(({key,content,item,edit:pending})=><div key={key} className="flex min-w-0 items-start gap-1 rounded-xl bg-md-surface-container ps-3"><p dir="auto" className="min-w-0 flex-1 py-3 text-sm whitespace-pre-wrap wrap-anywhere">{plainText(pending?contentOf(pending):content)}</p>
    {(!pending||pending.state==="queued")&&<button type="button" disabled={syncing||loading} title="Edit note" aria-label={`Edit note on ${place}`} className={actionButtonClass("quiet",true)} onClick={()=>pending?editWaiting(pending):item&&edit(place,item)}><Pencil aria-hidden="true" className="size-5"/></button>}</div>)}
  </li>;
 };
 return <div className="grid min-w-0 gap-6">
  <div className="grid gap-3">
   <div className="flex min-w-0 flex-wrap items-center gap-2"><p role="status" className="flex min-h-11 min-w-0 flex-1 items-center gap-2 text-sm font-medium">{count?<CloudUpload aria-hidden="true" className="size-5 shrink-0"/>:<CloudCheck aria-hidden="true" className="size-5 shrink-0"/>}<span>{count?`${count} ${count===1?"edit":"edits"} waiting`:syncing?"Refreshing chapter…":"Synced"}{stuck?`, ${stuck} to check`:""}</span></p>
    {count>0&&<><button type="button" title="Download a copy" aria-label="Download a copy of waiting edits" className={actionButtonClass("quiet",true)} onClick={download}><Download aria-hidden="true" className="size-5"/></button>
     <button type="button" title="Sync now" aria-label="Sync now" disabled={syncing} aria-busy={syncing} className={actionButtonClass("quiet",true)} onClick={()=>void sync().then(result=>{if(result==="offline")showActionToast("No connection. Edits are safe on this device.");})}><ButtonProgress pending={syncing}><RefreshCw aria-hidden="true" className="size-5"/></ButtonProgress></button></>}
    <button type="button" title="Lock" aria-label="Lock offline edits" className={actionButtonClass("quiet",true)} onClick={()=>{lock();setNotice("");}}><Lock aria-hidden="true" className="size-5"/></button></div>
   {said}
   {count>0&&<ul aria-label="Waiting edits" className="min-w-0 divide-y divide-border-subtle rounded-2xl bg-md-surface-container px-4">{box.operations.map(item=><li key={item.operationId} className="flex min-w-0 flex-wrap items-center gap-1 py-1"><div className="min-w-0 flex-1 basis-32 py-2"><p className="text-sm font-medium">{places[item.target.verseId]??(item.target.kind==="translation"?"Translation":"Note")}</p><p className="truncate text-[13px] text-fg-secondary"><span>{states[item.state]}</span> · <bdi>{contentOf(item).body.replace(/\{\{fn:(\d+)\}\}/g,"{$1}")}</bdi></p></div>
     {item.state==="queued"&&<><button type="button" disabled={syncing||loading} title="Edit" aria-label={`Edit waiting change to ${places[item.target.verseId]??"a verse"}`} className={actionButtonClass("quiet",true)} onClick={()=>editWaiting(item)}><Pencil aria-hidden="true" className="size-5"/></button><button type="button" disabled={syncing} title="Discard" aria-label={`Discard waiting change to ${places[item.target.verseId]??"a verse"}`} className={actionButtonClass("quiet",true)} onClick={()=>void discard(item)}><Trash2 aria-hidden="true" className="size-5"/></button></>}
     {(item.state==="conflict"||item.state==="blocked")&&<button type="button" disabled={syncing} className={actionButtonClass("tonal")} onClick={()=>void look(item)}>Review</button>}</li>)}</ul>}
  </div>
  <section aria-label="Chapter" className="grid min-w-0 gap-3">
   <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_6rem] items-end gap-3 sm:grid-cols-[minmax(0,1fr)_7rem_auto]"><SelectMenu fullWidth label="Book" value={book} disabled={loading} options={books.map(item=>({value:item.slug,label:item.title}))} onChange={next=>{setBook(next);setChapter("1");setChapterProblem("");}}/>
    <SelectMenu fullWidth label="Chapter" value={chapter} disabled={loading} options={Array.from({length:books.find(item=>item.slug===book)?.chapters??1},(_,index)=>({value:String(index+1),label:String(index+1)}))} onChange={next=>{setChapter(next);setChapterProblem("");}}/>
    <button type="button" disabled={syncing||loading||!book} aria-busy={loading} className={actionButtonClass(shown?"tonal":"primary")+" col-span-2 justify-self-end sm:col-span-1"} onClick={()=>void load(here)}><ButtonProgress pending={loading}>{shown?"Refresh chapter":"Open chapter"}</ButtonProgress></button></div>
   {chapterProblem&&<StatusNotice tone="error">{chapterProblem}</StatusNotice>}
   {shown?<><p className="text-sm text-fg-secondary">Ready for offline use while this page stays open.{shown.held>0&&` ${shown.held===1?"1 of your notes":`${shown.held} of your notes`} can only be changed online.`}</p><ol className="min-w-0 divide-y divide-border-subtle">{shown.verses.map(verse=>verseRow(shown,verse))}</ol></>
    :!loading&&!chapterProblem&&<p className="text-sm text-fg-secondary">Open each chapter you need in <bdi>{projectTitle}</bdi> before you go offline.</p>}
  </section>
  <button type="button" disabled={syncing} className={actionButtonClass("quiet")+" w-fit"} onClick={()=>void remove()}><Trash2 aria-hidden="true" className="size-4"/>Remove from this device</button>
  {draft&&<EditDialog draft={draft} saving={saving||syncing} problem={problem} onChange={setDraft} onClose={()=>void close()} onSave={()=>void save().then(kept=>{if(kept)void sync();})}/>}
  {review&&<ReviewDialog edit={review.edit} place={places[review.edit.target.verseId]??"Waiting edit"} latest={review.latest} busy={saving||syncing} problem={problem} onClose={()=>setReview(null)} onRetry={()=>void look(review.edit)} onSaved={()=>void settle(()=>session.discard(review.edit.operationId))} onMine={latest=>void settle(()=>session.keepMine(review.edit,latest.baseRevision))}/>}
  {confirmationDialog}
 </div>;
}
