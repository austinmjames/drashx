"use client";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {StatusNotice} from "@/app/components/status-notice";
import {useState,useEffect,useLayoutEffect,useCallback,useRef,useId} from "react";
import {canonicalLanguageTag,languageDirection,languageName} from "@/lib/language-availability";
import type {SectionTranslationState} from "@/lib/project-section-translation";
import {profileLanguages} from "@/lib/profile-options";
import {useRouter} from "next/navigation";
import {showActionToast} from "@/app/components/action-toast";
import {saveSectionTranslation} from "@/app/actions/section-translations";
import {accountControlClass, accountSecondaryButtonClass} from "@/app/components/account-fields";
import {commentaryDraftStorage} from "@/lib/commentary-draft";
import {keepSectionDraft,recoverSectionDraft,discardSectionDraft,sectionDraftMatches,type SectionDraft,type SectionDraftScope} from "@/lib/section-translation-draft";
import {Pencil,Plus} from "lucide-react";

export function SectionTranslationEditor({project,projectId,accountId,section,original,state}:{project:string;projectId:number;accountId:string;section:number;original:string;state:SectionTranslationState}){
 const router=useRouter(),languageList=useId();
 const [localSaved,setLocalSaved]=useState<{source:SectionTranslationState;value:SectionTranslationState}|null>(null);
 const saved=localSaved?.source===state?localSaved.value:state;
 const [editing,setEditing]=useState(false),[language,setLanguage]=useState("en"),[body,setBody]=useState(""),[revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState<string|null>(null),[baseline,setBaseline]=useState({language:"",body:""});
 const [scope,setScope]=useState<SectionDraftScope|null>(null),[recovered,setRecovered]=useState<SectionDraft|null>(null),[showOlder,setShowOlder]=useState(false),[storageWarning,setStorageWarning]=useState(false);
 const closed=useRef(false),submitting=useRef(false),recovery=useRef<HTMLDivElement>(null);
 const {confirm,confirmationDialog}=useActionConfirmation();
 const dirty=editing&&saved.editable&&(body!==baseline.body||language!==baseline.language);
 const matches=scope&&recovered&&sectionDraftMatches(scope,recovered,saved.items);
 useEffect(()=>{if(!dirty&&!busy)return;const prevent=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue="";};window.addEventListener("beforeunload",prevent);return()=>window.removeEventListener("beforeunload",prevent);},[dirty,busy]);
 useLayoutEffect(()=>{if(recovered)recovery.current?.querySelector<HTMLButtonElement>("button")?.focus({preventScroll:true});},[recovered]);
 const persist=useCallback((feedback:boolean)=>{
  if(!scope||!editing||!saved.editable||recovered||closed.current||submitting.current)return;
  const storage=commentaryDraftStorage();
  if(!dirty){if(storage)discardSectionDraft(storage,scope);if(feedback)setStorageWarning(false);return;}
  const kept=storage?keepSectionDraft(storage,scope,{revision,baselineBody:baseline.body,language,body}):false;
  if(feedback)setStorageWarning(!kept);
 },[scope,editing,saved.editable,recovered,dirty,revision,baseline.body,language,body]);
 const latestPersist=useRef(persist);
 useLayoutEffect(()=>{latestPersist.current=persist;},[persist]);
 useLayoutEffect(()=>{const flush=()=>latestPersist.current(false);window.addEventListener("pagehide",flush);return()=>{window.removeEventListener("pagehide",flush);flush();};},[]);
 useEffect(()=>{if(!editing||recovered||busy)return;const timer=window.setTimeout(()=>persist(true),350);return()=>window.clearTimeout(timer);},[editing,recovered,busy,persist]);
 function open(tag:string,text:string,value:number){
  if(!saved.editable||submitting.current)return;
  const next={accountId,projectId,sectionId:section,target:value===0?null:tag};
  const storage=commentaryDraftStorage();closed.current=false;
  setScope(next);setRecovered(storage?recoverSectionDraft(storage,next):null);setShowOlder(false);setStorageWarning(false);
  setLanguage(tag);setBody(text);setRevision(value);setBaseline({language:tag,body:text});setError(null);setEditing(true);
 }
 function discardRecovery(){
  const storage=commentaryDraftStorage();if(scope&&storage)discardSectionDraft(storage,scope);setRecovered(null);setShowOlder(false);
 }
 function restore(){
  if(!recovered||!matches)return;
  setLanguage(recovered.language);setBody(recovered.body);setRecovered(null);setShowOlder(false);
 }
 function finish(){closed.current=true;discardRecovery();setEditing(false);setStorageWarning(false);}
 async function submit(){
  if(submitting.current||!saved.editable||recovered)return;
  persist(true);
  const tag=canonicalLanguageTag(language);
  if(!tag||tag.toLowerCase()===original.toLowerCase()||!body.trim()||Array.from(body).length>20000){setError("Enter a different language tag and a translation of 1–20,000 characters.");return;}
  if(revision===0&&saved.items.some(item=>item.language.toLowerCase()===tag.toLowerCase())){setError("This language already has a translation. Choose Edit on that translation.");return;}
  submitting.current=true;setBusy(true);setError(null);
  try{const result=await saveSectionTranslation(project,section,tag,body,revision);
   if(result.ok){finish();setLocalSaved({source:state,value:result.state});showActionToast("Translation saved.");router.refresh();}
   else setError(result.conflict?"Another editor updated this translation. Your draft is retained. Reopen the latest saved version to review it.":"Could not save your translation. Your draft is still here.");
  }catch{setError("Could not save your translation. Your draft is still here.");}finally{submitting.current=false;setBusy(false);}
 }
 return <section className="grid gap-3" aria-label="Project translations">
  <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Project translations</h2>{saved.editable&&!editing&&<button type="button" className={accountSecondaryButtonClass} onClick={()=>open(saved.items.some(x=>x.language==="en")?"":"en","",0)}><Plus aria-hidden="true" className="size-4"/> Add translation</button>}</div>
  {saved.items.length?saved.items.map(item=><article key={item.language} className="grid gap-2 rounded-xl bg-md-surface-container p-3"><div className="flex items-center justify-between gap-2"><h3 className="text-sm font-medium">{languageName(item.language)}</h3>{saved.editable&&!editing&&<button type="button" className="grid size-11 place-items-center rounded-full hover:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring" aria-label={`Edit ${languageName(item.language)} translation`} onClick={()=>open(item.language,item.body,item.revision)}><Pencil aria-hidden="true" className="size-4"/></button>}</div><p lang={item.language} dir={languageDirection(item.language)} data-section-text-role="translation" className={"scripture-section whitespace-pre-wrap wrap-anywhere leading-7 "+(["ar","fa","ur"].includes(item.language.split("-")[0])?"scripture-ar":["he","hbo"].includes(item.language.split("-")[0])?"scripture-he":item.language.startsWith("grc")?"scripture-grc":"scripture-en")}>{item.body}</p></article>):!editing&&<p className="text-sm text-fg-secondary">No project translation yet. The original remains available.</p>}
  {editing&&saved.editable&&<>
    {recovered&&<StatusNotice tone="warning"><div ref={recovery} className="grid gap-2">
      <p>{matches?"An unsaved section translation is available in this tab.":"The saved translation changed or this language now has a translation. Review the older draft without replacing saved work."}</p>
      <div className="flex flex-wrap gap-2">{matches?<button type="button" className={accountSecondaryButtonClass} onClick={restore}>Recover draft</button>:<button type="button" className={accountSecondaryButtonClass} aria-expanded={showOlder} onClick={()=>setShowOlder(value=>!value)}>Review draft text</button>}<button type="button" className={accountSecondaryButtonClass} onClick={discardRecovery}>Discard draft</button></div>
      {showOlder&&<label className="grid gap-1">Recovered draft text<textarea readOnly dir="auto" rows={5} className={accountControlClass} value={[recovered.language,recovered.body].join("\n\n")}/></label>}
    </div></StatusNotice>}
    {storageWarning&&<StatusNotice tone="warning">The latest draft could not be stored in this tab. Keep the editor open or copy your text before leaving.</StatusNotice>}
    <form data-dx-authoring-editor data-dx-authoring-dirty={dirty?"true":"false"} aria-busy={busy} onSubmit={e=>{e.preventDefault();void submit();}} className="grid gap-2 rounded-xl bg-md-surface-container p-3">
      <fieldset disabled={busy||Boolean(recovered)} inert={Boolean(recovered)} className="grid min-w-0 gap-2">
        <label className="grid gap-1 text-sm font-medium">Translation language (BCP 47)<input aria-label="Translation language (BCP 47)" required disabled={revision>0||busy} value={language} list={languageList} onChange={e=>setLanguage(e.target.value)} className={accountControlClass} placeholder="en"/><datalist id={languageList}>{profileLanguages.filter(([code])=>canonicalLanguageTag(code)&&code!==original.toLowerCase()).map(([code,name])=><option key={code} value={code}>{name}</option>)}</datalist></label>
        <label className="grid gap-1 text-sm font-medium">Translation<textarea required dir="auto" lang={canonicalLanguageTag(language)??"und"} rows={6} disabled={busy} value={body} onChange={e=>setBody(e.target.value)} className={accountControlClass+" resize-y p-2"}/></label>
        {error&&<StatusNotice tone="error">{error}</StatusNotice>}
        <div className="flex flex-wrap gap-2"><button type="submit" disabled={busy} className={accountSecondaryButtonClass}>{busy?"Saving…":"Save translation"}</button><button type="button" disabled={busy} className={accountSecondaryButtonClass} onClick={async event=>{if(!dirty||await confirm({title:"Discard this translation draft?",description:"Unsaved translation changes will be lost. The last saved translation remains unchanged.",action:"Discard draft",destructive:true},event.currentTarget))finish();}}>Cancel</button></div>
      </fieldset>
    </form>
  </>}
  {confirmationDialog}
 </section>;
}
