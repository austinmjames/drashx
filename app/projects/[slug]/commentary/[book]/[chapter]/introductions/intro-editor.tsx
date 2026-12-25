"use client";

import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import OrderedList from "@tiptap/extension-ordered-list";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, List, ListOrdered, Save, Underline, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { HelpPopover } from "@/app/components/help-popover";
import { StatusNotice } from "@/app/components/status-notice";
import { showActionToast } from "@/app/components/action-toast";
import { WritingWordCount } from "@/app/components/writing-word-count";
import { commentaryWordCount } from "@/lib/writing-word-count";
import {introDocumentText,introFootnotes,type IntroNode} from "@/lib/chapter-intro-document";
import {articleCharacterCount,articleCountLabel,effectiveArticleLimit,LEGACY_ARTICLE_LIMIT} from "@/lib/article-length";
import { numberedArticleEditorDocument } from "@/lib/manuscript-footnotes";
import { FootnoteReference,replaceFootnoteDocument } from "@/app/components/manuscript-footnote-node";
import { footnotePlainText } from "@/lib/footnote-format";
import { CitationInsert, type ProjectSources } from "@/app/components/citation-insert";
import { ManuscriptFootnoteControls } from "@/app/components/manuscript-footnote-controls";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import {commentaryDraftStorage} from "@/lib/commentary-draft";
import {keepArticleDraft,recoverArticleDraft,discardArticleDraft,type ArticleDraft,type ArticleDraftScope} from "@/lib/article-draft";
import { referenceIconButton, ReferenceToolContents } from "../reference-toolbar-icons";

const StyledNumbers = OrderedList.extend({
  addAttributes() {
    return { ...this.parent?.(), listStyle: { default: "decimal",
      parseHTML: e => e.style.listStyleType || "decimal",
      renderHTML: ({ listStyle }) => ({ style: `list-style-type:${listStyle}` }),
    } };
  },
});
const extensions = [StarterKit.configure({heading:{ levels:[2,3] }, orderedList:false, blockquote:false, code:false, codeBlock:false, link:false, strike:false, horizontalRule:false}), StyledNumbers, FootnoteReference];
type Result = { error?: string; href?: string };

export function IntroEditor({ title, hideTitle = false, document, planLimit=LEGACY_ARTICLE_LIMIT, savedCount=0, revision, draftScope, sources, cancelHref, save, onCancel, onSaved }: { title: string; hideTitle?: boolean; document?: IntroNode;planLimit?:number;savedCount?:number;revision?:string;sources?:ProjectSources;draftScope?:ArticleDraftScope;cancelHref?:string; save: (d:FormData)=>Promise<Result>; onCancel?:()=>void; onSaved?:()=>void }) {
  const router = useRouter();
  const label = useId();
  const [pending, transition] = useTransition();
  const [error, setError] = useState("");
  const [baseTitle]=useState(title),[baseHideTitle]=useState(hideTitle),[baseRevision]=useState(revision??"new");
  const [localScope]=useState(draftScope);
  const [draftReady,setDraftReady]=useState(!localScope),[recovered,setRecovered]=useState<ArticleDraft|null>(null),[showOlder,setShowOlder]=useState(false);
  const [draftUnavailable,setDraftUnavailable]=useState(false),[mayHaveSaved,setMayHaveSaved]=useState(false);
  const closed=useRef(false),submitting=useRef(false),recovery=useRef<HTMLDivElement>(null);
  const {confirm,confirmationDialog}=useActionConfirmation();
  const [draftTitle,setDraftTitle]=useState(title);
  const [draftHideTitle,setDraftHideTitle]=useState(hideTitle);
  const [baselineProse,setBaselineProse]=useState<ProseMirrorNode|null>(null);
  const [initialDocument] = useState(() => document ? numberedArticleEditorDocument(document) : undefined);
  const editor = useEditor({extensions, immediatelyRender:false, content:initialDocument,
    onCreate:({editor:created})=>setBaselineProse(created.state.doc),
    editorProps:{attributes:{role:"textbox","aria-labelledby":label,"aria-multiline":"true",spellcheck:"true",dir:"auto",
      class:"mx-auto w-full min-w-0 min-h-[50dvh] max-w-[76ch] bg-canvas px-3 py-4 leading-relaxed sm:px-4 sm:py-5 [overflow-wrap:anywhere] focus:outline-none [&_h2]:my-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ol]:ps-7 [&_ul]:ps-7 [&_p+p]:mt-3"}},
  });
  const prose = useEditorState({ editor, selector: ({ editor }) => editor?.state.doc });
  // Compare normalized editor nodes, so initial document hydration and selection changes
  // do not mark the article dirty. Formatting and footnotes are part of the document.
  const dirty=draftTitle!==baseTitle||draftHideTitle!==baseHideTitle||Boolean(editor&&(!baselineProse||!(prose??editor.state.doc).eq(baselineProse)));
  const blocked=!draftReady||Boolean(recovered);
  useEffect(()=>{
    if(!localScope)return;
    const timer=window.setTimeout(()=>{const storage=commentaryDraftStorage();setRecovered(storage?recoverArticleDraft(storage,localScope):null);setDraftReady(true);},0);
    return()=>window.clearTimeout(timer);
  },[localScope]);
  useEffect(()=>{editor?.setEditable(!blocked&&!pending,false);},[editor,blocked,pending]);
  useEffect(()=>{if(recovered)recovery.current?.querySelector<HTMLButtonElement>("button")?.focus({preventScroll:true});},[recovered]);
  const persistDraft=useCallback((feedback:boolean,possiblySubmitted=mayHaveSaved)=>{
    if(!localScope||!draftReady||recovered||!editor||editor.isDestroyed||!baselineProse||closed.current||submitting.current)return;
    const storage=commentaryDraftStorage();
    const changed=draftTitle!==baseTitle||draftHideTitle!==baseHideTitle||!editor.state.doc.eq(baselineProse);
    if(!changed){if(storage)discardArticleDraft(storage,localScope);if(feedback)setDraftUnavailable(false);return;}
    const kept=storage?keepArticleDraft(storage,localScope,{baseline:baseRevision,title:draftTitle,hideTitle:draftHideTitle,document:editor.getJSON() as IntroNode,...(localScope.entryId===null&&possiblySubmitted?{possiblySubmitted:true}:{})}):false;
    if(feedback)setDraftUnavailable(!kept);
  },[localScope,draftReady,recovered,editor,baselineProse,draftTitle,draftHideTitle,baseTitle,baseHideTitle,baseRevision,mayHaveSaved]);
  const persistRef=useRef(persistDraft);
  useLayoutEffect(()=>{persistRef.current=persistDraft;},[persistDraft]);
  useLayoutEffect(()=>{
    const flush=()=>persistRef.current(false);
    window.addEventListener("pagehide",flush);
    return()=>{window.removeEventListener("pagehide",flush);flush();};
  },[]);
  useEffect(()=>{
    if(!localScope||!draftReady||recovered||pending||!baselineProse)return;
    const timer=window.setTimeout(()=>persistDraft(true),450);
    return()=>window.clearTimeout(timer);
  },[localScope,draftReady,recovered,pending,baselineProse,prose,persistDraft]);
  function discardRecovery(){const storage=commentaryDraftStorage();if(localScope&&storage)discardArticleDraft(storage,localScope);setRecovered(null);setShowOlder(false);setMayHaveSaved(false);}
  function restoreRecovery(){
    if(!recovered||!editor||recovered.baseline!==baseRevision)return;
    const restored=editor.chain().command(({tr})=>{tr.setMeta(replaceFootnoteDocument,true);return true;}).setContent(numberedArticleEditorDocument(recovered.document)).run();
    if(!restored){setError("The draft could not be restored. It remains available for review.");return;}
    setDraftTitle(recovered.title);setDraftHideTitle(recovered.hideTitle);setMayHaveSaved(recovered.possiblySubmitted===true);setRecovered(null);setShowOlder(false);setError("");
    requestAnimationFrame(()=>{if(!editor.isDestroyed)editor.commands.focus();});
  }
  async function cancelEditor(trigger:HTMLButtonElement){
    if(submitting.current||pending||blocked)return;
    if(dirty&&!(await confirm({title:"Discard unsaved article changes?",description:"This removes the draft from this tab. Your saved article is unchanged.",action:"Discard draft",destructive:true},trigger)))return;
    closed.current=true;const storage=commentaryDraftStorage();if(localScope&&storage)discardArticleDraft(storage,localScope);
    if(onCancel)onCancel();else if(cancelHref)router.push(cancelHref);
  }
  const wordCount = useMemo(() => editor
    ? commentaryWordCount((prose ?? editor.state.doc).toJSON()) : 0, [editor, prose]);
  const count=useMemo(()=>prose?articleCharacterCount(introDocumentText(prose.toJSON() as IntroNode)):savedCount,[prose,savedCount]);
  const allowed=effectiveArticleLimit(planLimit,savedCount);
  const formats = useEditorState({editor, selector: ({editor:e}) => ({
    bold:e?.isActive("bold")??false, italic:e?.isActive("italic")??false, underline:e?.isActive("underline")??false,
    h2:e?.isActive("heading",{level:2})??false, h3:e?.isActive("heading",{level:3})??false,
    bullet:e?.isActive("bulletList")??false, list:e?.isActive("orderedList")??false,
  })});
  const tools = [
    {name:"Heading",Icon:Heading2,on:formats?.h2,go:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
    {name:"Subheading",Icon:Heading3,on:formats?.h3,go:()=>editor?.chain().focus().toggleHeading({level:3}).run()},
    {name:"Bold",Icon:Bold,on:formats?.bold,go:()=>editor?.chain().focus().toggleBold().run()},
    {name:"Italic",Icon:Italic,on:formats?.italic,go:()=>editor?.chain().focus().toggleItalic().run()},
    {name:"Underline",Icon:Underline,on:formats?.underline,go:()=>editor?.chain().focus().toggleUnderline().run()},
    {name:"Bulleted list",Icon:List,on:formats?.bullet,go:()=>editor?.chain().focus().toggleBulletList().run()},
    {name:"Ordered list",Icon:ListOrdered,on:formats?.list,go:()=>editor?.chain().focus().toggleOrderedList().run()},
  ];
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!editor||blocked||submitting.current) return;
    const data = new FormData(e.currentTarget);
    if (!String(data.get("title") ?? "").trim()) {
      setError("Enter an article title.");
      e.currentTarget.querySelector<HTMLInputElement>('input[name="title"]')?.focus();
      return;
    }
    data.set("document",JSON.stringify(editor.getJSON())); setError("");
    const newAttempt=localScope?.entryId===null;
    persistDraft(true,newAttempt||mayHaveSaved);if(newAttempt)setMayHaveSaved(true);submitting.current=true;
    transition(async()=>{
      try {
        const result = await save(data);
        if (result.href) { closed.current=true;const storage=commentaryDraftStorage();if(localScope&&storage)discardArticleDraft(storage,localScope);showActionToast("Article saved."); router.push(result.href); router.refresh(); if(onSaved)onSaved();else onCancel?.(); }
        else {
          const message=result.error??"The article could not be saved.";
          if(newAttempt&&result.error&&!message.startsWith("The article could not be saved"))setMayHaveSaved(false);
          setError(message);
        }
      } catch { setError("The article could not be saved."); }
      finally{submitting.current=false;}
    });
  }
  return <><ManuscriptFootnoteControls editor={editor} disabled={pending||blocked} buttonClass={referenceIconButton} sources={sources}
    icon={<ReferenceToolContents kind="footnote" label="Add footnote" />}
    render={({button,list})=><form data-dx-authoring-editor data-dx-authoring-dirty={dirty} aria-busy={pending||!draftReady} onSubmit={submit} className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-4">
    {baseRevision!=="new"&&<input type="hidden" name="articleRevision" value={baseRevision}/>}
    {recovered&&<StatusNotice tone="warning"><div ref={recovery} className="grid gap-2">
      <p>{recovered.baseline===baseRevision?"An unsaved article draft is available in this tab.":"This article has a newer saved revision. Review the older draft without replacing it."}</p>{recovered.possiblySubmitted&&<p>We could not confirm a previous save. Check the article list before creating another copy.</p>}<div className="flex flex-wrap gap-2">
        {recovered.baseline===baseRevision?<button type="button" disabled={!editor} className={accountSecondaryButtonClass} onClick={restoreRecovery}>Recover draft</button>:<button type="button" className={accountSecondaryButtonClass} aria-expanded={showOlder} onClick={()=>setShowOlder(value=>!value)}>Review draft text</button>}
        <button type="button" className={accountSecondaryButtonClass} onClick={discardRecovery}>Discard draft</button>
      </div>{showOlder&&<label className="grid gap-1">Recovered draft text<textarea readOnly rows={5} className={accountControlClass} dir="auto" value={[recovered.title,introDocumentText(recovered.document),...introFootnotes(recovered.document).map(note=>`${note.number}. ${footnotePlainText(note.body)}`)].filter(Boolean).join("\n\n")}/></label>}
    </div></StatusNotice>}
    <fieldset disabled={pending||blocked} inert={blocked} className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-4">
    <div className="grid min-w-0 gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
      <label className="grid min-w-0 gap-1 text-sm font-medium">Title
        <input name="title" dir="auto" required pattern={".*\\S.*"} spellCheck maxLength={200}
          className={accountControlClass} value={draftTitle} onChange={event=>setDraftTitle(event.target.value)}/>
      </label>
      <div className="flex items-center gap-2">
        <label className="inline-flex min-h-11 w-fit items-center gap-2 text-sm">
          <input type="checkbox" name="hideTitle" checked={draftHideTitle} onChange={event=>setDraftHideTitle(event.target.checked)} className="size-5 accent-md-primary" />
          Hide title in PDF
        </label>
        <HelpPopover label="About hiding the article title">
          Leave the heading out of the PDF. The title stays visible in the project.
        </HelpPopover>
      </div>
    </div>
    <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
      <div id={label} className="text-sm font-medium">Article text</div>
      {editor && <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1"><WritingWordCount count={wordCount}/><span aria-label="Article character count" className={count>allowed?"text-xs font-medium text-status-error":"text-xs text-fg-secondary"}>{articleCountLabel(count)} / {articleCountLabel(allowed)} characters</span></div>}
    </div>
    {savedCount>planLimit&&<p className="text-xs text-fg-secondary">Your current limit is {articleCountLabel(planLimit)} characters. This existing article can be edited without increasing its saved length.</p>}
    <div className="min-w-0 rounded-2xl border border-border-control focus-within:ring-2 focus-within:ring-focus-ring">
      <div role="group" aria-label="Formatting controls" className="sticky top-[var(--site-header-height,5rem)] z-10 flex flex-wrap items-center gap-1 rounded-t-2xl bg-md-surface-container p-1">
        {tools.map(({name,Icon,on,go})=><button key={name} type="button" disabled={!editor || pending} title={name} aria-label={name} aria-pressed={Boolean(on)}
          className="inline-flex size-11 items-center justify-center rounded-full aria-pressed:bg-md-secondary-container focus-visible:outline-2 focus-visible:outline-focus-ring"
          onMouseDown={e=>e.preventDefault()} onClick={go}><Icon aria-hidden="true" className="size-5"/></button>)}
        {button}
        {editor&&sources&&<CitationInsert editor={editor} sources={sources} className={referenceIconButton}/>}
      </div>
      <EditorContent editor={editor} className="min-w-0 w-full max-w-full"/>
    </div>
    {list}
    {mayHaveSaved&&!recovered&&baseRevision==="new"&&!pending&&<StatusNotice tone="warning">A previous save may have reached the server. Check the article list before saving again.</StatusNotice>}
    {draftUnavailable&&<StatusNotice tone="warning">The latest draft could not be stored in this tab. Keep this editor open or copy the text before leaving.</StatusNotice>}
    <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 grid min-w-0 gap-2 rounded-xl border border-border-subtle bg-canvas p-2 xl:bottom-0">
      {error && <StatusNotice tone="error">{error}</StatusNotice>}
      <div className="flex flex-wrap gap-2">
      <button type="submit" className={accountButtonClass} disabled={pending || !editor}>
        <Save aria-hidden="true" className="size-4"/>{pending ? "Saving…" : "Save article"}
      </button>
      {(onCancel||cancelHref) && <button type="button" disabled={pending||blocked} onClick={event=>void cancelEditor(event.currentTarget)} className={accountSecondaryButtonClass}>
        <X aria-hidden="true" className="size-4"/> Cancel
      </button>}
      </div>
    </div>
  </fieldset>
  </form>} />{confirmationDialog}</>;
}
