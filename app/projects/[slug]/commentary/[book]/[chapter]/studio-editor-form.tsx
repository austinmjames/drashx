"use client";
import { ParagraphDirection } from "@/app/components/paragraph-direction";
import { WritingScopeNotice } from "@/app/components/writing-scope-notice";
import { EntryTags } from "@/app/components/entry-tags";
import { EditorFooter,EditorToolbar,editorCardClass,editorTextClass,editorTitleClass,editorToolClass } from "@/app/components/editor-chrome";

import { Extension,type JSONContent } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { EditorContent,useEditor,useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold,Italic,List,Maximize2,Minimize2,Underline } from "lucide-react";
import { useCallback,useEffect,useId,useLayoutEffect,useMemo,useRef,useState,useTransition,type FormEvent,type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { useCommentaryRefresh } from "./commentary-refresh";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { accountButtonClass,accountControlClass,accountSecondaryButtonClass } from "@/app/components/account-fields";
import { actionButtonClass } from "@/app/components/action-button";
import { Skeleton } from "@/app/components/skeleton";
import { dialogSurfaceClass } from "@/app/components/dialog-surface";
import { Field,inputClass } from "@/app/components/form-field";
import { SelectMenu } from "@/app/components/select-menu";
import { WritingWordCount } from "@/app/components/writing-word-count";
import { commentaryWordCount } from "@/lib/writing-word-count";
import { showActionToast } from "@/app/components/action-toast";
import { StatusNotice } from "@/app/components/status-notice";
import { useActionConfirmation } from "@/app/components/action-confirmation";
import { keepTranslationDraft,recoverTranslationDraft,discardTranslationDraft,type TranslationDraft } from "@/lib/translation-draft";
import { commentaryDraftStorage,discardCommentaryDraft,keepCommentaryDraft,recoverCommentaryDraft,type CommentaryDraft } from "@/lib/commentary-draft";
import { normalizeStudioDocument,unpackStudioEditorDocument,type StudioFootnote } from "@/lib/studio-document";
import { CitationInsert } from "@/app/components/citation-insert";
import { ManuscriptFootnoteControls } from "@/app/components/manuscript-footnote-controls";
import { FootnoteReference,replaceFootnoteDocument } from "@/app/components/manuscript-footnote-node";
import { TranslationMemory } from "./translation-memory";
import type { MemoryMatch } from "@/lib/translation-memory";
import { openTranslationFootnotes,packTranslationFootnotes,translationBodyLimit } from "@/lib/translation-footnotes";
import { footnotePlainText } from "@/lib/footnote-format";
import { packCommentaryFootnotes } from "@/lib/manuscript-footnotes";
import { ArticleReferencePicker } from "./article-reference-picker";
import { ArticleReferenceNode } from "@/app/components/article-reference-node";
import type { StudioResult } from "./studio-actions";

import type { EditorProps } from "./studio-editor";
import { StudioActionForm } from "./studio-action-form";

const translationKit = StarterKit.configure({
  blockquote: false, bold: false, bulletList: false, code: false, codeBlock: false,
  heading: false, horizontalRule: false, italic: false, link: false, listItem: false,
  listKeymap: false, orderedList: false, strike: false, underline: false,
});
const translationFootnoteRemoval = "drashx-translation-footnote-removal";
const translationExtensions = [translationKit, FootnoteReference.configure({
  confirmRemoval: (editor, count, apply) => editor.view.dom.dispatchEvent(
    new CustomEvent(translationFootnoteRemoval, { detail: { count, apply } }),
  ),
})];
const extensions = [StarterKit.configure({
  blockquote: false, code: false, codeBlock: false, heading: false, horizontalRule: false,
  orderedList: false, strike: false, link: false, hardBreak: false,
}), FootnoteReference, ArticleReferenceNode, ParagraphDirection];

/** The writing form itself. It brings the rich-text editor with it, so `StudioEditor` loads it on demand. */
export function StudioEditorForm({ suggestion, memoryProject, namedEdition, proposedTranslationName, proposedTranslationMetadata, proposedFamilyChoice, action, adminEditConfirmed, searchArticles, sources, verse, op, title, entry, document, value, style, end, endChoices, footnotes, edited, hideTrigger, fullPanel, translationBase, lockFullPanel, positionNeedsChoice, placement, draftScope, draftBaseline, translationDraftScope, translationRevision, toggleFullPanel, onResult, onCancel }:
  EditorProps & { fullPanel: boolean; toggleFullPanel: () => void; onResult: (result: StudioResult) => void; onCancel?: () => void }) {
  const translation = op === "translation";
  const refreshCommentary = useCommentaryRefresh();
  const [pending, transition] = useTransition();
  const submitting=useRef(false);
  const refocusFailedSave = useRef(false);
  const [noteType, setNoteType] = useState(style ?? "lemma");
  const [endVerse,setEndVerse] = useState(endChoices?.some(choice=>choice.value===end)?String(end):"");
  const commentaryLabel = useId();
  const advanced = useRef<HTMLDivElement>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [initialDraft] = useState(() => document && !translation
    ? unpackStudioEditorDocument(document, footnotes) : null);
  const [initialTranslation] = useState(() => translation ? openTranslationFootnotes(value ?? "", footnotes) : null);
  const [notes, setNotes] = useState(() => initialTranslation?.unlinked ?? initialDraft?.unlinked ?? footnotes);
  const [footnoteError, setFootnoteError] = useState("");
  const removeDialog = useRef<HTMLDialogElement>(null);
  const removeCancel = useRef<HTMLButtonElement>(null);
  const [removal, setRemoval] = useState<{ count: number; apply: () => void } | null>(null);
  const removeCount = removal?.count ?? 1;
  const removeTitle = useId();
  const removeDescription = useId();
  const titleBox = useRef<HTMLInputElement>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const recovery = useRef<HTMLDivElement>(null);
  const [localDraftScope] = useState(() => draftScope);
  const [localDraftBaseline] = useState(() => draftBaseline);
  const [draftReady, setDraftReady] = useState(false);
  const [recovered, setRecovered] = useState<CommentaryDraft | null>(null);
  const [commentaryStoreError,setCommentaryStoreError]=useState(false);
  const [saveUnconfirmed,setSaveUnconfirmed]=useState(false);
  const saveUnconfirmedRef=useRef(false);
  const retryConfirming=useRef(false);
  function markUnconfirmed(value:boolean){saveUnconfirmedRef.current=value;setSaveUnconfirmed(value);}
  const [draftVersion, touchDraft] = useState(0);
  const [commentaryOriginal,setCommentaryOriginal] = useState<string | null>(null);
  const [draftTitle,setDraftTitle]=useState(title??"");
  const [tags,setTags]=useState<string[]|null>(null);
  const [draftEnd,setDraftEnd]=useState(end==null?"":String(end));
  const commentaryClosed = useRef(false);
  const [showOlder, setShowOlder] = useState(false);
  const [translationScope]=useState(translationDraftScope);
  const [frozenRevision]=useState(translationRevision);
  const [frozenNamedEdition]=useState(namedEdition);
  const [translationReady,setTranslationReady]=useState(!translationScope);
  const [translationRecovery,setTranslationRecovery]=useState<TranslationDraft|null>(null);
  const [translationOlder,setTranslationOlder]=useState(false);
  const [translationStoreError,setTranslationStoreError]=useState(false);
  const [resetPending,setResetPending]=useState(false);
  const [translationOriginal]=useState(()=>{if((!translationScope&&!suggestion)||!initialTranslation)return null;try{return packTranslationFootnotes(initialTranslation.document,initialTranslation.unlinked);}catch{return null;}});
  const translationClosed=useRef(false);
  const {confirm:confirmDiscard,confirmationDialog}=useActionConfirmation();
  const translationBlocked=!translationReady||Boolean(translationRecovery);

  const router = useRouter();
  useLayoutEffect(() => {
    if (translation) return;
    if (recovered) {
      const notice = recovery.current;
      focusInCommentaryPane(notice?.querySelector("button:not(:disabled)") ?? null, notice, true);
    } else if (hideTrigger) {
      const input = titleBox.current;
      if (entry == null) {
        input?.focus({ preventScroll: true });
        return;
      }
      focusInCommentaryPane(input, input?.closest("label") ?? input, true);
      // The editor’s initial client layout can change height after it mounts.
      // Settle the reveal once more, but never steal focus from a user action.
      const frame = requestAnimationFrame(() => {
        if (globalThis.document.activeElement === input) focusInCommentaryPane(input, input?.closest("label") ?? input, true);
      });
      return () => cancelAnimationFrame(frame);
    }
  }, [entry, hideTrigger, recovered, translation]);

  const referenceSelection = useRef<{ from: number; to: number } | null>(null);
  // setEditable blocks browser input; the transaction guard also blocks
  // delayed commands (e.g. a picker callback) from changing the submitted document.
  const saveGuard = useMemo(() => Extension.create({
    name: "commentarySaveGuard",
    addProseMirrorPlugins() {
      const currentEditor = this.editor;
      return [new Plugin({ filterTransaction: tr => !tr.docChanged || currentEditor.options.editable !== false })];
    },
  }), []);
  const editor = useEditor({
    extensions: translation ? translationExtensions : [...extensions, saveGuard],
    immediatelyRender: false,
    onCreate: ({editor})=>{if(!translation)setCommentaryOriginal(JSON.stringify({title:title??"",style:style??"lemma",end:endChoices ? (endChoices.some(choice=>choice.value===end)?String(end):"") : (end==null?"":String(end)),document:editor.getJSON(),notes}));},
    content: (initialTranslation?.document ?? initialDraft?.document) as JSONContent | undefined,
    // Delegate spelling suggestions to the browser and its selected dictionaries.
    editorProps: { attributes: { role: "textbox", "aria-labelledby": commentaryLabel, ...(!translation||suggestion?{"aria-describedby":commentaryLabel+"-scope"}:{}), "aria-multiline": "true", spellcheck: "true", dir: "auto", "data-editor-text": "",
      class: `${editorTextClass} min-h-32 ${translation ? "scripture-en whitespace-pre-wrap" : "[&_ul]:list-disc [&_ul]:ps-5 [&_p+p]:mt-2"}` } },
  }, [commentaryLabel, translation]);
  useEffect(() => {
    if (!translation || !editor) return;
    const surface = editor.view.dom;
    function requestConfirmation(event: Event) {
      const detail = (event as CustomEvent<{ count: number; apply: () => void }>).detail;
      setRemoval(current => current ?? detail);
    }
    surface.addEventListener(translationFootnoteRemoval, requestConfirmation);
    if(!translationScope)surface.focus({preventScroll:true});
    return () => surface.removeEventListener(translationFootnoteRemoval, requestConfirmation);
  }, [editor, translation,translationScope]);
  useLayoutEffect(() => {
    if (!editor) return;
    if (translation) editor.setEditable(!pending&&!resetPending&&!translationBlocked, false);
    else {
      editor.setEditable(!pending&&!submitting.current, false);
      if (!pending && refocusFailedSave.current) {
        refocusFailedSave.current = false;
        // Do not steal focus from another control the author intentionally opened.
        if (globalThis.document.activeElement === globalThis.document.body || formRef.current?.contains(globalThis.document.activeElement)) {
          editor.view.dom.focus({preventScroll:true});
        }
      }
    }
  }, [editor, pending,resetPending,translation,translationBlocked]);
  useEffect(()=>{
    if(!translationScope)return;
    const timer=window.setTimeout(()=>{
      const storage=commentaryDraftStorage();
      setTranslationRecovery(storage?recoverTranslationDraft(storage,translationScope):null);
      setTranslationReady(true);
    },0);
    return()=>window.clearTimeout(timer);
  },[translationScope]);
  useEffect(()=>{
    if(!translationScope||!translationReady||!editor)return;
    if(translationRecovery)recovery.current?.querySelector<HTMLButtonElement>("button")?.focus({preventScroll:true});
    else editor.view.dom.focus({preventScroll:true});
  },[translationScope,translationReady,editor,translationRecovery]);

  useLayoutEffect(() => {
    const dialog = removeDialog.current;
    if (!removal || !dialog || dialog.open || submitting.current) return;
    dialog.showModal();
    removeCancel.current?.focus();
  }, [removal]);
  useEffect(() => {
    if (!localDraftScope || translation) return;
    const timer = window.setTimeout(() => {
      const storage = commentaryDraftStorage();
      const draft = storage ? recoverCommentaryDraft(storage,localDraftScope) : null;
      setRecovered(draft);
      setDraftReady(true);
    },0);
    return () => window.clearTimeout(timer);
  },[localDraftScope,translation]);

  useEffect(() => {
    if (translation || !editor) return;
    const mark = () => touchDraft(value => value + 1);
    editor.on("update",mark);
    return () => {editor.off("update",mark);};
  },[localDraftScope,editor,translation]);

  const normalizedDraft = recovered ? normalizeStudioDocument(JSON.stringify(recovered.document)) : null;
  function dropDraft() {
    const storage = commentaryDraftStorage();
    if (localDraftScope && storage) discardCommentaryDraft(storage,localDraftScope);
    setRecovered(null);
    setShowOlder(false);
    setCommentaryStoreError(false);
    markUnconfirmed(false);
  }
  function restoreDraft() {
    if (!recovered || !editor || recovered.baseline !== draftBaseline) return;

    markUnconfirmed(entry==null&&recovered.saveUnconfirmed===true);
    setDraftTitle(recovered.title);
    setTags(recovered.tags ?? null);
    if (["lemma","note","callout"].includes(recovered.style)) setNoteType(recovered.style);
    if (advanced.current) {
      const field = advanced.current.querySelector<HTMLInputElement | HTMLSelectElement>("[name=end]");
      if (endChoices) {
        if(recovered.end===""||endChoices.some(choice=>String(choice.value)===recovered.end))setEndVerse(recovered.end);
      } else if(field)setDraftEnd(recovered.end);
    }
    const used = new Set<number>();
    const restoredNotes = recovered.footnotes.flatMap(value => {
      if (!value || typeof value !== "object") return [];
      const note = value as Partial<StudioFootnote>;
      const n = note.sort_order;
      if (typeof n !== "number" || !Number.isInteger(n) || n < 1 || n > 9999 || used.has(n) ||
        typeof note.body !== "string" || note.body.length > 12000) return [];
      used.add(n);
      return [{sort_order:n,body:note.body}];
    });
    if (normalizedDraft) {
      const restored = unpackStudioEditorDocument(normalizedDraft.document, restoredNotes);
      editor.chain().command(({tr}) => { tr.setMeta(replaceFootnoteDocument, true); return true; })
        .setContent(restored.document as JSONContent).run();
      setNotes(restored.unlinked);
    }
    setRecovered(null);
    setShowOlder(false);
    touchDraft(value => value + 1);
    requestAnimationFrame(() => editor.commands.focus());
  }

  const prose = useEditorState({ editor, selector: ({ editor }) => editor?.state.doc });
  // The editor-state subscription can be null before the first prose
  // transaction. Title, style and range are edits independently of prose.
  const commentaryDoc = prose ?? editor?.state.doc;
  const commentarySnapshot = !translation && commentaryDoc ? {title:draftTitle,style:noteType,end:endChoices?endVerse:draftEnd,document:commentaryDoc.toJSON(),notes}:null;
  const initialEnd = endChoices ? (endChoices.some(choice=>choice.value===end)?String(end):"") : (end==null?"":String(end));
  const metadataDirty = tags !== null || draftTitle !== (title??"") || noteType !== (style??"lemma") || (endChoices?endVerse:draftEnd) !== initialEnd;
  const commentaryDirty = !translation && Boolean(recovered || saveUnconfirmed || metadataDirty || (commentaryOriginal!==null && commentarySnapshot && JSON.stringify(commentarySnapshot)!==commentaryOriginal));
  function storeSubmittedDraft(draft:CommentaryDraft,uncertain:boolean){
    if(!localDraftScope||!localDraftBaseline)return;
    const storage=commentaryDraftStorage();
    const clean={...draft};delete clean.saveUnconfirmed;
    const kept=storage?keepCommentaryDraft(storage,localDraftScope,{...clean,...(uncertain?{saveUnconfirmed:true as const}:{})}):false;
    // If a quota/size failure leaves an older recoverable note, guard that
    // older copy too rather than silently treating the previous save as safe.
    if(!kept&&uncertain&&storage){
      const prior=recoverCommentaryDraft(storage,localDraftScope);
      if(prior)keepCommentaryDraft(storage,localDraftScope,{...prior,saveUnconfirmed:true});
    }
    setCommentaryStoreError(!kept);
  }
  const persistCommentary = (feedback=false) => {
    if (!localDraftScope || !localDraftBaseline || !draftReady || recovered || translation || !editor || editor.isDestroyed || commentaryClosed.current || submitting.current) return false;
    const storage = commentaryDraftStorage();
    if (!storage) {if(feedback&&commentaryDirty)setCommentaryStoreError(true);return false;}
    if (!commentaryDirty&&!saveUnconfirmedRef.current) {discardCommentaryDraft(storage,localDraftScope);if(feedback)setCommentaryStoreError(false);return true;}
    const snapshot=commentarySnapshot;
    if(!snapshot)return false;
    try {
      const packed=packCommentaryFootnotes(snapshot.document,notes);
      const kept=keepCommentaryDraft(storage,localDraftScope,{baseline:localDraftBaseline,title:snapshot.title,style:snapshot.style,end:snapshot.end,footnotes:packed.notes,document:packed.document,...(tags?{tags}:{}),...(entry==null&&saveUnconfirmedRef.current?{saveUnconfirmed:true as const}:{})});
      if(feedback)setCommentaryStoreError(!kept);
      return kept;
    } catch {if(feedback)setCommentaryStoreError(true);return false;}
  };
  const commentFlush=useRef(persistCommentary);
  useLayoutEffect(()=>{commentFlush.current=persistCommentary;});
  useLayoutEffect(()=>{
    if (!translation && (draftVersion || commentaryDirty || saveUnconfirmed) && !pending) commentFlush.current(true);
  },[translation,draftVersion,commentaryDirty,draftReady,notes,noteType,endVerse,tags,prose,pending,saveUnconfirmed]);
  useEffect(()=>{
    if (translation || (!commentaryDirty && !pending)) return;
    const protect=(event:BeforeUnloadEvent)=>{
      if (submitting.current || !commentFlush.current()) {event.preventDefault();event.returnValue="";}
    };
    const flush=()=>{commentFlush.current();};
    window.addEventListener("beforeunload",protect);
    window.addEventListener("pagehide",flush);
    return()=>{window.removeEventListener("beforeunload",protect);window.removeEventListener("pagehide",flush);};
  },[translation,commentaryDirty,pending]);
  const translationPacked=useMemo(()=>{
    if(!translationScope||!editor)return null;
    try{return packTranslationFootnotes((prose??editor.state.doc).toJSON(),notes);}catch{return null;}
  },[translationScope,editor,prose,notes]);
  const translationDirty=Boolean(translationScope&&editor&&(!translationPacked||!translationOriginal||JSON.stringify(translationPacked)!==JSON.stringify(translationOriginal)));
  const persistTranslation=useCallback((feedback:boolean)=>{
    if(!translationScope||!frozenRevision||!translationReady||translationRecovery||!editor||editor.isDestroyed||submitting.current||translationClosed.current)return;
    const storage=commentaryDraftStorage();
    let packed:ReturnType<typeof packTranslationFootnotes>;
    try{packed=packTranslationFootnotes(editor.getJSON(),notes);}catch{if(feedback)setTranslationStoreError(true);return;}
    if(JSON.stringify(packed)===JSON.stringify(translationOriginal)){
      if(storage)discardTranslationDraft(storage,translationScope);
      if(feedback)setTranslationStoreError(false);return;
    }
    const kept=storage?keepTranslationDraft(storage,translationScope,{baseline:frozenRevision.baseline,...packed}):false;
    if(feedback)setTranslationStoreError(!kept);
  },[translationScope,frozenRevision,translationReady,translationRecovery,editor,notes,translationOriginal]);
  const persistTranslationRef=useRef(persistTranslation);
  useLayoutEffect(()=>{persistTranslationRef.current=persistTranslation;},[persistTranslation]);
  useLayoutEffect(()=>{
    if(!translationScope)return;
    const flush=()=>persistTranslationRef.current(false);
    window.addEventListener("pagehide",flush);
    return()=>{window.removeEventListener("pagehide",flush);flush();};
  },[translationScope]);
  useEffect(()=>{
    if(!translationScope||!translationReady||translationRecovery||pending||!editor)return;
    const timer=window.setTimeout(()=>persistTranslation(true),350);return()=>window.clearTimeout(timer);
  },[translationScope,translationReady,translationRecovery,pending,editor,prose,persistTranslation]);
  function clearTranslation(){
    const storage=commentaryDraftStorage();
    if(translationScope&&storage)discardTranslationDraft(storage,translationScope);
    setTranslationRecovery(null);setTranslationOlder(false);
  }
  function restoreTranslation(){
    if(!translationRecovery||!editor||translationRecovery.baseline!==frozenRevision?.baseline)return;
    const restored=openTranslationFootnotes(translationRecovery.body,translationRecovery.notes);
    if(!editor.chain().command(({tr})=>{tr.setMeta(replaceFootnoteDocument,true);return true;}).setContent(restored.document as JSONContent).run()){
      setFootnoteError("The draft could not be restored. It remains available for review.");return;
    }
    setNotes(restored.unlinked);setTranslationRecovery(null);setTranslationOlder(false);
  }

  /** Fills the open draft only. Saving stays a separate step, and Undo puts the earlier draft back. */
  function applyMemory(match: MemoryMatch) {
    if (!editor) return;
    const before = editor.getJSON(), wording = openTranslationFootnotes(match.body, []).document as JSONContent;
    editor.chain().focus().setContent(wording, { emitUpdate: true }).run();
    const after = JSON.stringify(editor.getJSON());
    if (after === JSON.stringify(before)) return;
    showActionToast(`Wording from ${match.reference} added`, "success", { action: { label: "Undo", onClick: () => {
      if (editor.isDestroyed) return;
      if (JSON.stringify(editor.getJSON()) === after) editor.chain().focus().setContent(before, { emitUpdate: true }).run();
      else editor.chain().focus().undo().run();
    } } });
  }

  // On the first editor render the subscription can still have its null
  // snapshot; read the mounted editor directly until transactions arrive.
  const wordCount = useMemo(() => editor && !translation
    ? commentaryWordCount((prose ?? editor.state.doc).toJSON()) : 0, [editor, prose, translation]);
  const formats = useEditorState({ editor, selector: ({ editor }) => ({
    bold: Boolean(editor?.isActive("bold")), italic: Boolean(editor?.isActive("italic")),
    underline: Boolean(editor?.isActive("underline")), list: Boolean(editor?.isActive("bulletList")),
  }) });
  const tools = [
    { label: "Bold", icon: Bold, active: formats?.bold, toggle: () => editor?.chain().focus().toggleBold().run() },
    { label: "Italic", icon: Italic, active: formats?.italic, toggle: () => editor?.chain().focus().toggleItalic().run() },
    { label: "Underline", icon: Underline, active: formats?.underline, toggle: () => editor?.chain().focus().toggleUnderline().run() },
    { label: "Bulleted list", icon: List, active: formats?.list, toggle: () => editor?.chain().focus().toggleBulletList().run() },
  ];

  function askRemove(count: number, apply: () => void) {
    setRemoval(current => current ?? { count, apply });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    if(submitting.current||retryConfirming.current||positionNeedsChoice||recovered||(localDraftScope&&!draftReady)||(translation&&(translationBlocked||resetPending)))return;
    const priorUnconfirmed=!translation&&entry==null&&saveUnconfirmedRef.current;
    if(priorUnconfirmed){
      retryConfirming.current=true;
      let accepted=false;
      try{accepted=await confirmDiscard({title:"Save another commentary?",description:"The previous save was not confirmed. Check the commentary list first. Saving again could create a duplicate.",action:"Save another note"},form.querySelector<HTMLButtonElement>("button[type=submit]"));}
      finally{retryConfirming.current=false;}
      if(!accepted||!form.isConnected||submitting.current)return;
    }
    const data = new FormData(form);
    let submittedCommentary:CommentaryDraft|null=null;
    if (adminEditConfirmed) data.set("adminEditConfirmed", "1");
    if(submitting.current || positionNeedsChoice || recovered || (localDraftScope && !draftReady) || (translation&&(translationBlocked||resetPending))) return;
    data.set("op", suggestion ? translation ? "suggest-translation" : "suggest" : op);
    if (suggestion) data.set("seen", suggestion.seen);
    if (!translation && !suggestion && tags) data.set("tags", JSON.stringify(tags));
    if (placement && !translation && entry == null) {
      data.set("placement","anchored");
      data.set("previous",placement.previous?.toString() ?? "");
      data.set("next",placement.next?.toString() ?? "");
    }
    setFootnoteError("");
    if (translation && translationBase) data.set("translationBase", translationBase);
    if(translation&&frozenNamedEdition){data.set("namedWorkId",String(frozenNamedEdition.workId));data.set("namedEditionId",frozenNamedEdition.editionId===null?"":String(frozenNamedEdition.editionId));if(proposedTranslationName)data.set("namedTranslationName",proposedTranslationName);if(proposedTranslationName&&proposedTranslationMetadata){data.set("namedAbbreviation",proposedTranslationMetadata.abbreviation??"");data.set("namedEditionYear",proposedTranslationMetadata.editionYear?.toString()??"");}if(proposedFamilyChoice!==undefined&&proposedTranslationName){data.set("familyMode",proposedFamilyChoice===null?"new":"reuse");if(proposedFamilyChoice){data.set("familyAnchor",String(proposedFamilyChoice.editionId));data.set("familyAnchorRevision",String(proposedFamilyChoice.editionRevision));data.set("familyId",proposedFamilyChoice.familyId===null?"":String(proposedFamilyChoice.familyId));data.set("familyRevision",String(proposedFamilyChoice.familyRevision));}}}
    data.set("verse", String(verse));
    if (entry != null) data.set("entry", String(entry));
    if (!editor || removeDialog.current?.open) return;
    if (translation) {
      try {
        const packed = packTranslationFootnotes(editor.getJSON(), notes);
        if (!packed.body.replace(/\{\{fn:[1-9]\d{0,3}\}\}/g, "").trim() || packed.body.trim().length > translationBodyLimit) {
          setFootnoteError("Enter English text of up to 20,000 characters.");
          editor.commands.focus();
          return;
        }
        if (suggestion && translationOriginal && JSON.stringify(packed) === JSON.stringify(translationOriginal)) {
          setFootnoteError("Change the wording before sending it.");
          editor.commands.focus();
          return;
        }
        data.set("translation", packed.body);
        data.set("footnotes", JSON.stringify(packed.notes));
        if(frozenRevision){
          data.set("translationRevision",frozenRevision.updatedAt??"absent");
          data.set("translationExpectedNotes",JSON.stringify(frozenRevision.notes));
          persistTranslation(true);
        }
      } catch {
        setFootnoteError("Check the footnotes. Each needs text, and a verse can have at most 100.");
        return;
      }
    } else {
      try {
        const packed = packCommentaryFootnotes(editor.getJSON(), notes);
        data.set("footnotes", JSON.stringify(packed.notes));
        data.set("document", JSON.stringify(packed.document));
        // Keep the exact submitted draft before freezing or awaiting the server.
        // A rejected request (or a tab closing while saving) must not lose it.
        if(localDraftBaseline){
          submittedCommentary={baseline:localDraftBaseline,title:String(data.get("title")??""),style:noteType,end:String(data.get("end")??""),footnotes:packed.notes,document:packed.document,...(tags?{tags}:{})};
          storeSubmittedDraft(submittedCommentary,entry==null);
        }
        if(entry==null)markUnconfirmed(true);
      } catch { setFootnoteError("Check the footnotes. Each needs text, and a document can have at most 100."); return; }
    }
    submitting.current=true;
    // Synchronous: users can type before the transition render commits.
    if (!translation) editor.setEditable(false, false);
    transition(async () => {
      try {
        const result = await action(data);
        if (result.ok) {
          const storage = commentaryDraftStorage();
          if (!translation) {commentaryClosed.current=true;markUnconfirmed(false);setCommentaryStoreError(false);}
          if (localDraftScope && storage) discardCommentaryDraft(storage,localDraftScope);
          if(translationScope){translationClosed.current=true;clearTranslation();}
        }
        if (!translation && !result.ok) {
          refocusFailedSave.current=true;
          if(entry==null){
            const uncertain=priorUnconfirmed||result.saveUnconfirmed===true;
            markUnconfirmed(uncertain);
            if(submittedCommentary)storeSubmittedDraft(submittedCommentary,uncertain);
          }
        }
        onResult(result);
        if (result.ok) {
          if (refreshCommentary && !translation) {
            await refreshCommentary().catch(() => showActionToast("Saved. Reload this page to refresh the commentary.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } }));
          } else router.refresh();
        }
      } catch {
        if (!translation) refocusFailedSave.current = true;
        if(!translation&&entry==null){
          markUnconfirmed(true);
          if(submittedCommentary)storeSubmittedDraft(submittedCommentary,true);
          onResult({ok:false,saveUnconfirmed:true,message:"The save could not be confirmed. Check the commentary list before trying again."});
        }else onResult({ ok: false, message: "The change could not be saved. Try again." });
      } finally {submitting.current=false;}
    });
  }

  function toggleOptions() {
    setOptionsOpen(open => !open);
    if (!optionsOpen) requestAnimationFrame(revealOptions);
  }
  function revealOptions() {
    const details = advanced.current;
    if (!details || !fullPanel) return;
    const scroller = details.closest<HTMLElement>("[data-studio-expanded-editor]");
    if (!scroller) return;
    // Reveal only inside the editor; scrolling the reader behind it would
    // lose the author's place. The actions stay in flow after these fields.
    const bounds = scroller.getBoundingClientRect();
    const fields = details.getBoundingClientRect();
    const toolbar = scroller.querySelector<HTMLElement>("[data-editor-toolbar]");
    const top = Math.max(bounds.top, toolbar?.getBoundingClientRect().bottom ?? bounds.top) + 8;
    const bottom = Math.min(bounds.bottom, window.innerHeight) - 8;
    if (fields.bottom > bottom) {
      scroller.scrollBy({ top: Math.min(fields.bottom - bottom, Math.max(0, fields.top - top)), behavior: "instant" });
    }
  }

  const ExpandIcon = fullPanel ? Minimize2 : Maximize2;
  const expandLabel = fullPanel ? "Restore editor size" : "Expand commentary editor";
  function renderForm({button,list}: {button?:ReactNode; list?:ReactNode}) { return <>
      {recovered && <StatusNotice tone="warning">
        <div ref={recovery} className="grid gap-2">
          <p>{recovered.baseline === draftBaseline ? (recovered.saveUnconfirmed?"A previous save was not confirmed. Recover the draft, but check the commentary list before saving again.":"An unsaved draft is available in this tab.") : "The saved note changed. Review the older draft before using it."}</p>
          <div className="flex flex-wrap gap-2">
            {recovered.baseline === draftBaseline
              ? <button type="button" disabled={!editor} className={accountSecondaryButtonClass} onClick={restoreDraft}>Recover draft</button>
              : <button type="button" className={accountSecondaryButtonClass} aria-expanded={showOlder} onClick={() => setShowOlder(value=>!value)}>Review draft text</button>}
            <button type="button" className={accountSecondaryButtonClass} onClick={dropDraft}>Discard draft</button>
          </div>
          {showOlder && <label className="grid gap-1">Recovered draft text
            <textarea className={`${accountControlClass} py-2`} readOnly rows={5} value={[recovered.title,normalizedDraft?.body].filter(Boolean).join("\n\n")} />
          </label>}
        </div>
      </StatusNotice>}
      {translationRecovery&&<StatusNotice tone="warning"><div ref={recovery} className="grid gap-2">
        <p>{translationRecovery.baseline===frozenRevision?.baseline?"An unsaved translation draft is available in this tab.":"The saved translation or source edition changed. Review the older draft without replacing the current text."}</p>
        <div className="flex flex-wrap gap-2">
          {translationRecovery.baseline===frozenRevision?.baseline?<button type="button" disabled={!editor} className={accountSecondaryButtonClass} onClick={restoreTranslation}>Recover draft</button>:<button type="button" className={accountSecondaryButtonClass} aria-expanded={translationOlder} onClick={()=>setTranslationOlder(value=>!value)}>Review draft text</button>}
          <button type="button" className={accountSecondaryButtonClass} onClick={clearTranslation}>Discard draft</button>
        </div>
        {translationOlder&&<label className="grid gap-1">Recovered draft text<textarea readOnly dir="auto" rows={5} className={accountControlClass} value={[translationRecovery.body,...translationRecovery.notes.map(note=>`${note.sort_order}. ${footnotePlainText(note.body)}`)].join("\n\n")}/></label>}
      </div></StatusNotice>}
      {!translation&&commentaryStoreError&&<StatusNotice tone="warning">The latest commentary draft could not be stored in this tab. Keep the editor open or copy your text.</StatusNotice>}
      {!translation&&entry==null&&saveUnconfirmed&&!pending&&!recovered&&<StatusNotice tone="warning">The previous save was not confirmed. Check the commentary list before saving again to avoid a duplicate.</StatusNotice>}
      {translationStoreError&&<StatusNotice tone="warning">The latest translation draft could not be stored in this tab. Keep the editor open or copy your text.</StatusNotice>}
      <form data-dx-authoring-editor data-dx-commentary-editor={!translation||undefined} data-dx-authoring-dirty={translation ? (translationScope?translationDirty:undefined) : commentaryDirty} aria-busy={pending||resetPending||!translationReady} ref={formRef} onSubmit={submit} onChange={!translation ? () => touchDraft(value=>value+1) : undefined} className={translation || fullPanel ? "grid min-w-0 gap-3" : "mt-2 grid min-w-0 gap-3"}>
        <fieldset disabled={pending || resetPending || Boolean(recovered)||translationBlocked} inert={Boolean(recovered)||translationBlocked||(!translation&&pending)} className="grid min-w-0 gap-3">
          <div className={editorCardClass}>
          <span id={commentaryLabel} className="sr-only">{translation ? "English translation" : "Commentary"}</span>
          {(!translation||suggestion)&&<WritingScopeNotice kind={suggestion ? translation ? "translationSuggestion" : "suggestion" : "manuscript"} id={commentaryLabel+"-scope"} className="px-3 pt-2"/>}
          {!translation && <div className="flex min-w-0 items-center border-b border-border-subtle">
            <input ref={titleBox} name="title" aria-label="Title" spellCheck dir="auto" maxLength={200} value={draftTitle} onChange={event=>setDraftTitle(event.currentTarget.value)} required={noteType === "callout"}
              placeholder={noteType === "callout" ? "Title" : "Title (optional)"} className={editorTitleClass} />
            {!lockFullPanel && <button type="button" aria-label={expandLabel} title={expandLabel} aria-pressed={fullPanel}
              className={editorToolClass} onMouseDown={event => event.preventDefault()} onClick={toggleFullPanel}><ExpandIcon aria-hidden="true" className="size-5" /></button>}
          </div>}
          <EditorToolbar tools={translation ? [] : tools} disabled={!editor} className={`${translation ? "rounded-t-2xl" : "sticky z-10"} ${translation ? "" : fullPanel ? "top-0" : "top-16 md:top-4"}`}>
            {button}
            {!translation && editor && sources && <CitationInsert editor={editor} sources={sources} />}
            {!translation && editor && searchArticles && <ArticleReferencePicker search={searchArticles}
                prepare={() => { const { from, to } = editor.state.selection; referenceSelection.current = { from, to }; }}
                insert={reference => {
                  const current = referenceSelection.current ?? editor.state.selection;
                  editor.chain().focus().insertContentAt(current, [
                    { type: "articleReference", attrs: reference }, { type: "text", text: " " },
                  ]).run();
                }} />}
          </EditorToolbar>
          {editor ? <EditorContent editor={editor} className={`min-w-0 ${fullPanel && !translation ? "[&_.tiptap]:min-h-[44dvh]" : ""}`} /> : <Skeleton className="m-3 h-32" />}
          {list && <div className="px-3 pb-3">{list}</div>}
          {footnoteError && <div className="p-3"><StatusNotice tone="error">{footnoteError}</StatusNotice></div>}
          {suggestion && <div className="border-t border-border-subtle p-3"><Field label="Reason (optional)"><textarea name="reason" rows={2} maxLength={1000} dir="auto" className={inputClass} /></Field></div>}
          <EditorFooter options={translation ? undefined : { label: "Editor options", open: optionsOpen, controls: `${commentaryLabel}-options`, onToggle: toggleOptions }}
            save={{ send: Boolean(suggestion), label: suggestion ? "Send suggestion" : translation ? "Save translation" : "Save commentary", pending, disabled: positionNeedsChoice || !editor || Boolean(localDraftScope && !draftReady) }}
            cancel={onCancel && { onClick: async event => {
              if (submitting.current) return;
              if(translationScope&&translationDirty&&!await confirmDiscard({title:"Discard unsaved translation changes?",description:"The saved project translation is unchanged. This removes the unsaved draft from this tab.",action:"Discard draft",destructive:true},event.currentTarget))return;
              if(translationScope){translationClosed.current=true;clearTranslation();}
              if(!translation && commentaryDirty && !await confirmDiscard({title:"Discard unsaved commentary changes?",description:"Your saved commentary is unchanged. This removes the unsaved draft from this tab.",action:"Discard draft",destructive:true},event.currentTarget))return;
              if(!translation) commentaryClosed.current=true;
              dropDraft();
              onCancel();
            } }}>
            {editor && !translation && <WritingWordCount count={wordCount} />}
          </EditorFooter>
          {!translation && <div id={`${commentaryLabel}-options`} ref={advanced} hidden={!optionsOpen} className="grid min-w-0 gap-3 border-t border-border-subtle p-3 sm:grid-cols-2">
            <div className="grid min-w-0 gap-1 text-sm font-medium"><span>Type</span>
              <SelectMenu fullWidth name="style" label="Type" value={noteType}
                options={[{value:"lemma",label:"Default"},{value:"note",label:"Boxed"},{value:"callout",label:"Callout"}]}
                onChange={value=>{setNoteType(value);touchDraft(v=>v+1);}}/>
            </div>
            {endChoices?<div className="grid min-w-0 gap-1 text-sm font-medium"><span>Ending verse</span>
              <SelectMenu fullWidth name="end" label="Ending verse" value={endVerse}
                options={[{value:"",label:"Optional"},...endChoices.map(choice=>({value:String(choice.value),label:choice.label}))]}
                onChange={value=>{setEndVerse(value);touchDraft(v=>v+1);}}/>
            </div>:<label className="grid min-w-0 gap-1 text-sm font-medium">Ending verse
              <input name="end" type="number" min={1} value={draftEnd} onChange={event=>setDraftEnd(event.currentTarget.value)} placeholder="Optional"
                className={accountControlClass} onInvalid={() => setOptionsOpen(true)} />
            </label>}
            {optionsOpen && !suggestion && <EntryTags kind="commentary" entry={entry ?? null} value={tags} onChange={next=>{setTags(next);touchDraft(v=>v+1);}} />}
          </div>}
          </div>
        </fieldset>
        {translation && memoryProject && <TranslationMemory project={memoryProject} verse={verse} disabled={!editor || pending || resetPending || translationBlocked} onUse={applyMemory} />}
      </form>
      {!translation && pending && <p role="status" className="sr-only">{suggestion ? "Sending suggestion…" : "Saving commentary…"}</p>}
      {translation && edited && !translationBlocked && !pending && <StudioActionForm action={action} confirm={translationDirty?"Reset this verse to the base English translation and discard unsaved changes?":"Reset this verse to the base English translation?"} className="mt-2" onPendingChange={setResetPending} onSaved={translationScope?()=>{translationClosed.current=true;clearTranslation();onCancel?.();}:undefined}>
        <input type="hidden" name="op" value="reset-translation" />
        {translationBase && <input type="hidden" name="translationBase" value={translationBase} /> }
        {frozenNamedEdition&&<><input type="hidden" name="namedWorkId" value={frozenNamedEdition.workId}/><input type="hidden" name="namedEditionId" value={frozenNamedEdition.editionId??""}/></>}
        <input type="hidden" name="verse" value={verse} />
        {frozenRevision&&<><input type="hidden" name="translationRevision" value={frozenRevision.updatedAt??"absent"}/><input type="hidden" name="translationExpectedNotes" value={JSON.stringify(frozenRevision.notes)}/></>}
        <button type="submit" className={`${actionButtonClass("quiet")} w-fit`}>Reset to base English</button>
      </StudioActionForm>}
  </>;
  }
  return <><ManuscriptFootnoteControls editor={editor} disabled={pending || resetPending || Boolean(recovered)||translationBlocked}
    sources={sources}
    unlinked={notes} changeUnlinked={rows=>{if(submitting.current)return;setNotes(rows);touchDraft(value=>value+1);}} render={renderForm}
    confirmUnlinkedRemoval={translation ? apply => askRemove(1, apply) : undefined} />
    {translation && <dialog ref={removeDialog} aria-labelledby={removeTitle} aria-describedby={removeDescription}
      onKeyDown={event=>{if(event.key==="Escape") event.stopPropagation();}}
      onClose={()=>setRemoval(null)}
      className={dialogSurfaceClass + " m-auto w-[min(25rem,calc(100%-2rem))] max-h-[85dvh] overflow-auto p-5"}>
      <div className="grid gap-3">
        <h2 id={removeTitle} className="text-lg font-semibold">{removeCount === 1 ? "Delete this footnote?" : `Delete these ${removeCount} footnotes?`}</h2>
        <p id={removeDescription} className="text-sm text-fg-secondary">This removes the footnote from the translation and the Footnotes list.</p>
        <div className="flex flex-wrap justify-end gap-2">
          <button ref={removeCancel} type="button" className={accountSecondaryButtonClass} onClick={()=>removeDialog.current?.close()}>Cancel</button>
          <button type="button" className={accountButtonClass} onClick={()=>{
            removeDialog.current?.close();
            removal?.apply();
            if (globalThis.document.activeElement === globalThis.document.body) editor?.view.dom.focus({preventScroll:true});
          }}>Delete</button>
        </div>
      </div>
    </dialog>}
  {confirmationDialog}</>;
}
