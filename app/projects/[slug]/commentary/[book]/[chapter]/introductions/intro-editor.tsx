"use client";

import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { EntryTags } from "@/app/components/entry-tags";
import { EditorFooter, EditorToolbar, editorCardClass, editorTitleClass } from "@/app/components/editor-chrome";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import { ParagraphDirection } from "@/app/components/paragraph-direction";
import { ArticleTables } from "@/app/components/article-table";
import { ArticleTableMenu } from "@/app/components/article-table-menu";
import type { Node as ProseMirrorNode } from "@tiptap/pm/model";
import OrderedList from "@tiptap/extension-ordered-list";
import StarterKit from "@tiptap/starter-kit";
import { Bold, Heading2, Heading3, Italic, List, ListOrdered, Underline } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Field, inputClass } from "@/app/components/form-field";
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
import { ArticleReferenceNode } from "@/app/components/article-reference-node";
import { ArticleReferencePicker } from "../article-reference-picker";
import type { findCommentaryArticles } from "../article-reference-actions";
import { ManuscriptFootnoteControls } from "@/app/components/manuscript-footnote-controls";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import {commentaryDraftStorage} from "@/lib/commentary-draft";
import {keepArticleDraft,recoverArticleDraft,discardArticleDraft,type ArticleDraft,type ArticleDraftScope} from "@/lib/article-draft";

const StyledNumbers = OrderedList.extend({
  addAttributes() {
    return { ...this.parent?.(), listStyle: { default: "decimal",
      parseHTML: e => e.style.listStyleType || "decimal",
      renderHTML: ({ listStyle }) => ({ style: `list-style-type:${listStyle}` }),
    } };
  },
});
const extensions = [StarterKit.configure({document:false, heading:{ levels:[2,3] }, orderedList:false, blockquote:false, code:false, codeBlock:false, link:false, strike:false, horizontalRule:false}), StyledNumbers, FootnoteReference, ArticleReferenceNode, ArticleTables, ParagraphDirection];
type Result = { error?: string; href?: string; /** A suggestion went to the project editors. */ sent?: true; /** Saved, except for this. */ warning?: string };
export type SearchArticles = (query: string) => ReturnType<typeof findCommentaryArticles>;

export function IntroEditor({ title, hideTitle = false, document, planLimit=LEGACY_ARTICLE_LIMIT, savedCount=0, revision, entry, draftScope, sources, searchArticles, cancelHref, suggestion = false, save, onCancel, onSaved }: { /** New wording for the editors to decide on, from a member who cannot change the article. */ suggestion?: boolean; title: string; hideTitle?: boolean; document?: IntroNode;planLimit?:number;savedCount?:number;revision?:string;/** The saved article. A new one has none. */entry?:number;sources?:ProjectSources;searchArticles?:SearchArticles;draftScope?:ArticleDraftScope;cancelHref?:string; save: (d:FormData)=>Promise<Result>; onCancel?:()=>void; onSaved?:()=>void }) {
  const router = useRouter();
  const label = useId();
  const [pending, transition] = useTransition();
  const [error, setError] = useState("");
  const [optionsOpen,setOptionsOpen]=useState(false);
  const [baseTitle]=useState(title),[baseHideTitle]=useState(hideTitle),[baseRevision]=useState(revision??"new");
  const [localScope]=useState(draftScope);
  const [draftReady,setDraftReady]=useState(!localScope),[recovered,setRecovered]=useState<ArticleDraft|null>(null),[showOlder,setShowOlder]=useState(false);
  const [draftUnavailable,setDraftUnavailable]=useState(false),[mayHaveSaved,setMayHaveSaved]=useState(false);
  const referenceSelection=useRef<{from:number;to:number}|null>(null);
  const closed=useRef(false),submitting=useRef(false),recovery=useRef<HTMLDivElement>(null);
  const {confirm,confirmationDialog}=useActionConfirmation();
  const [draftTitle,setDraftTitle]=useState(title);
  const [draftHideTitle,setDraftHideTitle]=useState(hideTitle);
  const [tags,setTags]=useState<string[]|null>(null);
  const [baselineProse,setBaselineProse]=useState<ProseMirrorNode|null>(null);
  const [initialDocument] = useState(() => document ? numberedArticleEditorDocument(document) : undefined);
  const editor = useEditor({extensions, immediatelyRender:false, content:initialDocument,
    onCreate:({editor:created})=>setBaselineProse(created.state.doc),
    editorProps:{attributes:{role:"textbox","aria-labelledby":label,"aria-describedby":label+"-scope","aria-multiline":"true",spellcheck:"true",dir:"auto","data-editor-text":"",
      class:"mx-auto w-full min-w-0 min-h-[50dvh] max-w-[76ch] px-3 py-4 leading-relaxed sm:px-4 sm:py-5 [overflow-wrap:anywhere] focus:outline-none [&_h2]:my-3 [&_h2]:text-2xl [&_h2]:font-semibold [&_h3]:my-3 [&_h3]:text-xl [&_h3]:font-semibold [&_ul]:list-disc [&_ol]:list-decimal [&_ol]:ps-7 [&_ul]:ps-7 [&_p+p]:mt-3 [&_td_p+p]:mt-2 [&_th_p+p]:mt-2"}},
  });
  const prose = useEditorState({ editor, selector: ({ editor }) => editor?.state.doc });
  // Compare normalized editor nodes, so initial document hydration and selection changes
  // do not mark the article dirty. Formatting and footnotes are part of the document.
  const dirty=tags!==null||draftTitle!==baseTitle||draftHideTitle!==baseHideTitle||Boolean(editor&&(!baselineProse||!(prose??editor.state.doc).eq(baselineProse)));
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
    const changed=tags!==null||draftTitle!==baseTitle||draftHideTitle!==baseHideTitle||!editor.state.doc.eq(baselineProse);
    if(!changed){if(storage)discardArticleDraft(storage,localScope);if(feedback)setDraftUnavailable(false);return;}
    const kept=storage?keepArticleDraft(storage,localScope,{baseline:baseRevision,title:draftTitle,hideTitle:draftHideTitle,document:editor.getJSON() as IntroNode,...(tags?{tags}:{}),...(localScope.entryId===null&&possiblySubmitted?{possiblySubmitted:true}:{})}):false;
    if(feedback)setDraftUnavailable(!kept);
  },[localScope,draftReady,recovered,editor,baselineProse,draftTitle,draftHideTitle,tags,baseTitle,baseHideTitle,baseRevision,mayHaveSaved]);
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
    setDraftTitle(recovered.title);setDraftHideTitle(recovered.hideTitle);setTags(recovered.tags??null);setMayHaveSaved(recovered.possiblySubmitted===true);setRecovered(null);setShowOlder(false);setError("");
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
    bullet:e?.isActive("bulletList")??false, list:e?.isActive("orderedList")??false, table:e?.isActive("table")??false,
  })});
  const tools = [
    {label:"Heading",icon:Heading2,unavailable:formats?.table,active:formats?.h2,toggle:()=>editor?.chain().focus().toggleHeading({level:2}).run()},
    {label:"Subheading",icon:Heading3,unavailable:formats?.table,active:formats?.h3,toggle:()=>editor?.chain().focus().toggleHeading({level:3}).run()},
    {label:"Bold",icon:Bold,active:formats?.bold,toggle:()=>editor?.chain().focus().toggleBold().run()},
    {label:"Italic",icon:Italic,active:formats?.italic,toggle:()=>editor?.chain().focus().toggleItalic().run()},
    {label:"Underline",icon:Underline,active:formats?.underline,toggle:()=>editor?.chain().focus().toggleUnderline().run()},
    {label:"Bulleted list",icon:List,unavailable:formats?.table,active:formats?.bullet,toggle:()=>editor?.chain().focus().toggleBulletList().run()},
    {label:"Ordered list",icon:ListOrdered,unavailable:formats?.table,active:formats?.list,toggle:()=>editor?.chain().focus().toggleOrderedList().run()},
  ];
  function submit(e:FormEvent<HTMLFormElement>) {
    e.preventDefault(); if (!editor||blocked||submitting.current) return;
    const data = new FormData(e.currentTarget);
    if (!String(data.get("title") ?? "").trim()) {
      setError("Enter an article title.");
      e.currentTarget.querySelector<HTMLInputElement>('input[name="title"]')?.focus();
      return;
    }
    data.set("document",JSON.stringify(editor.getJSON()));if(tags)data.set("tags",JSON.stringify(tags)); setError("");
    const newAttempt=localScope?.entryId===null;
    persistDraft(true,newAttempt||mayHaveSaved);if(newAttempt)setMayHaveSaved(true);submitting.current=true;
    transition(async()=>{
      try {
        const result = await save(data);
        if (result.href || result.sent) { closed.current=true;const storage=commentaryDraftStorage();if(localScope&&storage)discardArticleDraft(storage,localScope);if(result.warning)showActionToast(result.warning,"error");else showActionToast(result.sent?"Suggestion sent.":"Article saved."); if(result.href)router.push(result.href); router.refresh(); if(onSaved)onSaved();else onCancel?.(); }
        else {
          const message=result.error??(suggestion?"The suggestion could not be sent.":"The article could not be saved.");
          if(newAttempt&&result.error&&!message.startsWith("The article could not be saved"))setMayHaveSaved(false);
          setError(message);
        }
      } catch { setError(suggestion?"The suggestion could not be sent.":"The article could not be saved."); }
      finally{submitting.current=false;}
    });
  }
  return <><ManuscriptFootnoteControls editor={editor} disabled={pending||blocked} sources={sources}
    render={({button,list})=><form data-dx-authoring-editor data-dx-authoring-dirty={dirty} aria-busy={pending||!draftReady} onSubmit={submit} className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-4">
    {baseRevision!=="new"&&<input type="hidden" name="articleRevision" value={baseRevision}/>}
    {recovered&&<StatusNotice tone="warning"><div ref={recovery} className="grid gap-2">
      <p>{recovered.baseline===baseRevision?"An unsaved article draft is available in this tab.":"This article has a newer saved revision. Review the older draft without replacing it."}</p>{recovered.possiblySubmitted&&<p>We could not confirm a previous save. Check the article list before creating another copy.</p>}<div className="flex flex-wrap gap-2">
        {recovered.baseline===baseRevision?<button type="button" disabled={!editor} className={accountSecondaryButtonClass} onClick={restoreRecovery}>Recover draft</button>:<button type="button" className={accountSecondaryButtonClass} aria-expanded={showOlder} onClick={()=>setShowOlder(value=>!value)}>Review draft text</button>}
        <button type="button" className={accountSecondaryButtonClass} onClick={discardRecovery}>Discard draft</button>
      </div>{showOlder&&<label className="grid gap-1">Recovered draft text<textarea readOnly rows={5} className={accountControlClass} dir="auto" value={[recovered.title,introDocumentText(recovered.document),...introFootnotes(recovered.document).map(note=>`${note.number}. ${footnotePlainText(note.body)}`)].filter(Boolean).join("\n\n")}/></label>}
    </div></StatusNotice>}
    <fieldset disabled={pending||blocked} inert={blocked} className="grid min-w-0 w-full grid-cols-[minmax(0,1fr)] gap-4">
    <div className={editorCardClass}>
      <div className="border-b border-border-subtle"><input name="title" aria-label="Title" placeholder="Title" dir="auto" required pattern={".*\\S.*"} spellCheck maxLength={200}
        className={editorTitleClass} value={draftTitle} onChange={event=>setDraftTitle(event.target.value)}/></div>
      <span id={label} className="sr-only">Article text</span>
      <WritingScopeNotice kind={suggestion?"articleSuggestion":"manuscript"} id={label+"-scope"} className="px-3 pt-2"/>
      <EditorToolbar tools={tools} disabled={!editor||pending} className="sticky top-[var(--site-header-height,5rem)] z-10">
        {editor&&<ArticleTableMenu editor={editor} disabled={pending}/>}
        {button}
        {editor&&sources&&<CitationInsert editor={editor} sources={sources}/>}
        {editor&&searchArticles&&<ArticleReferencePicker search={searchArticles}
          prepare={()=>{const {from,to}=editor.state.selection;referenceSelection.current={from,to};}}
          insert={reference=>{editor.chain().focus().insertContentAt(referenceSelection.current??editor.state.selection,[{type:"articleReference",attrs:reference},{type:"text",text:" "}]).run();}}/>}
      </EditorToolbar>
      <EditorContent editor={editor} className="min-w-0 w-full max-w-full"/>
      {list&&<div className="px-3 pb-3">{list}</div>}
      <div className="sticky bottom-[calc(3.75rem+env(safe-area-inset-bottom))] z-20 rounded-b-2xl bg-surface xl:bottom-0">
        {error && <div className="border-t border-border-subtle p-2"><StatusNotice tone="error">{error}</StatusNotice></div>}
        {suggestion&&<div className="border-t border-border-subtle p-3"><Field label="Reason (optional)"><textarea name="reason" rows={2} maxLength={1000} dir="auto" className={inputClass}/></Field></div>}
        <EditorFooter options={suggestion?undefined:{label:"Editor options",open:optionsOpen,controls:`${label}-options`,onToggle:()=>setOptionsOpen(open=>!open)}}
          save={{send:suggestion,label:suggestion?"Send suggestion":"Save article",pending,disabled:!editor}} cancel={onCancel||cancelHref?{disabled:pending||blocked,onClick:event=>void cancelEditor(event.currentTarget)}:undefined}>
          {editor&&<WritingWordCount count={wordCount}/>}
          {editor&&(count>allowed*0.8||savedCount>planLimit)&&<span aria-label="Article character count" className={count>allowed?"font-medium text-status-error":undefined}>{articleCountLabel(count)} / {articleCountLabel(allowed)} characters</span>}
        </EditorFooter>
        {!suggestion&&<div id={`${label}-options`} hidden={!optionsOpen} className="border-t border-border-subtle px-3 py-1">
          <label className="flex min-h-11 w-fit items-center gap-2 text-sm">
            <input type="checkbox" name="hideTitle" checked={draftHideTitle} onChange={event=>setDraftHideTitle(event.target.checked)} className="size-5" />
            Hide title in PDF
          </label>
          {optionsOpen&&<div className="max-w-xl pb-2"><EntryTags kind="article" entry={entry??null} value={tags} onChange={setTags}/></div>}
        </div>}
      </div>
    </div>
    {savedCount>planLimit&&<p className="text-xs text-fg-secondary">Your limit is {articleCountLabel(planLimit)} characters. You can edit this article, but not make it longer.</p>}
    {mayHaveSaved&&!recovered&&baseRevision==="new"&&!pending&&<StatusNotice tone="warning">A previous save may have reached the server. Check the article list before saving again.</StatusNotice>}
    {draftUnavailable&&<StatusNotice tone="warning">The latest draft could not be stored in this tab. Keep this editor open or copy the text before leaving.</StatusNotice>}
  </fieldset>
  </form>} />{confirmationDialog}</>;
}
