"use client";
import { StudioProjectTitle, StudioProjectSwitcher } from "@/app/components/studio-project-title";
import { TranslationEditAffordance } from "./translation-edit-affordance";
import {originalNamedTranslationLabel,type NamedProjectTranslation} from "@/lib/named-project-translations";
import { TranslationLockDialog } from "./translation-lock-dialog";
import type { ProjectTranslationBase } from "@/lib/project-translation-base";

import { Extension, Node as EditorNode, type JSONContent } from "@tiptap/core";
import { Plugin } from "@tiptap/pm/state";
import { EditorContent, useEditor, useEditorState } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { Bold, ChevronDown, MessageSquare, Italic, List, Maximize2, Minimize2, Pencil, Save, Settings, Underline, X } from "lucide-react";
import { useCallback, useContext, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { announceTranslationCoverage } from "@/lib/reader-coverage";
import { useCommentaryRefresh } from "./commentary-refresh";
import { focusInCommentaryPane } from "./commentary-pane-focus";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { dialogSurfaceClass } from "@/app/components/dialog-surface";
import { SelectMenu } from "@/app/components/select-menu";
import { WritingWordCount } from "@/app/components/writing-word-count";
import { commentaryWordCount } from "@/lib/writing-word-count";
import { showActionToast } from "@/app/components/action-toast";
import { isolateWritingPane } from "@/lib/focus-writing";
import { StatusNotice } from "@/app/components/status-notice";
import {useActionConfirmation} from "@/app/components/action-confirmation";
import {PendingIndicator} from "@/app/components/pending-indicator";
import {keepTranslationDraft,recoverTranslationDraft,discardTranslationDraft,type TranslationDraft,type TranslationDraftScope} from "@/lib/translation-draft";
import { commentaryDraftStorage, discardCommentaryDraft, keepCommentaryDraft, recoverCommentaryDraft, type CommentaryDraft, type CommentaryDraftScope } from "@/lib/commentary-draft";
import { normalizeStudioDocument, unpackStudioEditorDocument, type StudioFootnote } from "@/lib/studio-document";
import { CitationInsert, type ProjectSources } from "@/app/components/citation-insert";
import { ManuscriptFootnoteControls } from "@/app/components/manuscript-footnote-controls";
import { FootnoteReference, replaceFootnoteDocument } from "@/app/components/manuscript-footnote-node";
import { TranslationMemory } from "./translation-memory";
import type { MemoryMatch } from "@/lib/translation-memory";
import { openTranslationFootnotes, packTranslationFootnotes, translationBodyLimit } from "@/lib/translation-footnotes";
import { footnotePlainText } from "@/lib/footnote-format";
import { packCommentaryFootnotes } from "@/lib/manuscript-footnotes";
import type { CommentaryPlacement } from "@/lib/commentary-placement";
import type { CommentaryNode } from "@/lib/commentary-document";
import { ArticleReferencePicker } from "./article-reference-picker";
import { referenceIconButton, ReferenceToolContents } from "./reference-toolbar-icons";
import { parseArticleReference } from "@/lib/article-reference";
import type { findCommentaryArticles } from "./article-reference-actions";
import type { StudioResult } from "./studio-actions";

type Action = (data: FormData) => Promise<StudioResult>;
export const ArticleReferenceNode = EditorNode.create({
  name: "articleReference",
  group: "inline",
  inline: true,
  atom: true,
  addAttributes: () => ({ articleId: { default: null }, label: { default: "" } }),
  renderText({ node }) { return parseArticleReference(node.attrs)?.label ?? "Article reference"; },
  renderHTML({ node }) {
    return ["span", { class: "mx-0.5 rounded bg-md-secondary-container px-1 text-md-on-secondary-container" },
      parseArticleReference(node.attrs)?.label ?? "Article reference"];
  },
});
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
}), FootnoteReference, ArticleReferenceNode];

export function StudioActionForm({ action, children, confirm, reset = false, closeOnSave = false, className, onSaved, onPendingChange }: {
  action: Action; children: ReactNode; confirm?: string; reset?: boolean; closeOnSave?: boolean; className?: string; onSaved?: () => void; onPendingChange?: (pending:boolean)=>void;
}) {
  const [state, setState] = useState<StudioResult>();
  const [pending, transition] = useTransition();
  const running=useRef(false);
  const [pendingLabel,setPendingLabel]=useState("Working…");
  useEffect(()=>onPendingChange?.(pending),[pending,onPendingChange]);
  const router = useRouter();
  const refreshCommentary = useCommentaryRefresh();
  const confirmation=useActionConfirmation();
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(pending||running.current)return;
    const form = event.currentTarget;
    const data = new FormData(form);
    if (confirm && !await confirmation.confirm({title:confirm,description:"This changes the saved content. You cannot undo this action.",action:confirm.startsWith("Delete")?"Delete reply":"Reset translation",destructive:true},(event.nativeEvent as SubmitEvent).submitter as HTMLElement|null)) return;
    if(running.current||!form.isConnected)return;
    running.current=true;
    const op=String(data.get("op")??"");
    setPendingLabel(op==="delete-reply"?"Deleting reply…":op==="reset-translation"?"Resetting translation…":op==="resolve-reply"?"Updating reply…":"Saving…");
    setState(undefined);
    transition(async () => {
      try {
        const result = await action(data);
        if (result.ok) {
          announceTranslationCoverage(result.translationCoverage);
          if (reset) form.reset();
          if (closeOnSave) { const details = form.closest("details"); details?.removeAttribute("open"); focusInCommentaryPane(details?.querySelector("summary") ?? null); }
          onSaved?.();
          showActionToast(result.message);
          if (refreshCommentary) {
            await refreshCommentary().catch(() => showActionToast("Saved. Reload this page to refresh the commentary.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } }));
          } else router.refresh();
        } else setState(result);
      } catch { setState({ ok: false, message: "The change could not be saved. Try again." }); }
      finally{running.current=false;}
    });
  }
  return <form onSubmit={submit} data-dx-studio-action className={`relative ${className??""}`}>
    <fieldset disabled={pending} aria-busy={pending||undefined} className="grid min-w-0 gap-2">{children}</fieldset>
    <PendingIndicator active={pending} label={pendingLabel} className="pointer-events-none absolute end-0 top-0 z-10"/>
    {state && !state.ok && <div className="mt-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
    {confirmation.confirmationDialog}
  </form>;
}

type TranslationRevision={updatedAt:string|null;notes:StudioFootnote[];baseline:string};
import type {TranslationFamilyEdition} from "@/lib/project-translation-families";
type EditorProps = {/** The project whose earlier wording may be offered while translating. */ memoryProject?:string; sources?:ProjectSources; namedEdition?:NamedProjectTranslation; familyChoices?:TranslationFamilyEdition[]; proposedFamilyChoice?:TranslationFamilyEdition|null; suggestedTranslationName?:string; proposedTranslationName?:string; translationDraftScope?:TranslationDraftScope;translationRevision?:TranslationRevision;draftScope?: CommentaryDraftScope; draftBaseline?: string; adminEditConfirmed?: boolean; translationBase?: ProjectTranslationBase; firstEditEdition?: string; action: Action; searchArticles?: (query:string) => ReturnType<typeof findCommentaryArticles>; verse: number; op: "translation" | "commentary"; title?: string;
  entry?: number; document?: CommentaryNode; value?: string; style?: string; end?: number; endChoices?: {value: number; label: string}[];
  footnotes: StudioFootnote[]; label: string; targetReference: string; open?: boolean; edited?: boolean; hideTrigger?: boolean; lockFullPanel?: boolean; placement?: CommentaryPlacement; positionNeedsChoice?: boolean; composerHeader?: ReactNode; onPositionConflict?: () => void; onDismiss?: (result?: StudioResult) => void };

export function StudioEditor({ children, ...props }: EditorProps & { children?: ReactNode }) {
  const projectIdentity=useContext(StudioProjectTitle);
  const naming=props.namedEdition?.editionId===null?props.namedEdition:undefined;
  const requiresConfirmation = props.op === "translation" && Boolean(props.firstEditEdition||naming);
  const [proposedTranslationName,setProposedTranslationName]=useState<string>();
  const [proposedFamilyChoice,setProposedFamilyChoice]=useState<TranslationFamilyEdition|null|undefined>();
  const [confirmLock,setConfirmLock] = useState(Boolean(props.open && requiresConfirmation));
  const rootRef = useRef<HTMLDivElement>(null);
  const editorRegion = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(Boolean(props.open && !requiresConfirmation));
  const [opened, setOpened] = useState(Boolean(props.open && !requiresConfirmation));
  const [fullPanel, setFullPanel] = useState(Boolean(props.open && props.lockFullPanel));
  const [state, setState] = useState<StudioResult>();
  const trigger = useRef<HTMLButtonElement>(null);
  const restoreFocus = useRef(false);
  const translation = props.op === "translation";
  const targetId = useId();

  useEffect(() => {
    if (!expanded && restoreFocus.current) {
      restoreFocus.current = false;
      trigger.current?.focus({ preventScroll: true });
    }
  }, [expanded]);

  useLayoutEffect(() => {
    if (!opened || !expanded || !fullPanel) return;
    const region = editorRegion.current;
    const pane = region?.closest<HTMLElement>(".studio-commentary-surface");
    if (region && pane) return isolateWritingPane(region, pane);
  }, [opened, expanded, fullPanel]);

  function close(value?: StudioResult) {
    if (translation) restoreFocus.current = true;
    setExpanded(false);
    setFullPanel(false);
    props.onDismiss?.(value);
  }

  function toggle() {
    if (!expanded && requiresConfirmation) {
      setConfirmLock(true);
      return;
    }
    setState(undefined);
    setOpened(true);
    setExpanded(!expanded);
  }

  function result(value: StudioResult) {
    if (value.ok) {
      announceTranslationCoverage(value.translationCoverage);
      showActionToast(value.message);
      setState(undefined);
      setOpened(false);
      close(value);
    } else {setState(value);if(props.lockFullPanel) showActionToast(value.message,"error");if(value.positionConflict) props.onPositionConflict?.();}
  }

  return <div ref={rootRef} className="min-w-0">
    {confirmLock && requiresConfirmation && <TranslationLockDialog edition={props.firstEditEdition} naming={naming?{category:naming.workTitle,original:originalNamedTranslationLabel(naming),initial:proposedTranslationName??props.suggestedTranslationName??"My "+naming.workTitle+" translation",familyChoices:props.familyChoices}:undefined}
      onCancel={() => {setConfirmLock(false);requestAnimationFrame(() => trigger.current?.focus());}}
      onContinue={(name,choice) => {setProposedTranslationName(name);setProposedFamilyChoice(choice);setConfirmLock(false);setState(undefined);setOpened(true);setExpanded(true);}} />}
    {!props.hideTrigger && (translation ? !expanded && <TranslationEditAffordance label={props.label} onEdit={toggle} triggerRef={trigger}>{children}</TranslationEditAffordance> : <button type="button" aria-expanded={expanded} aria-label={props.label} title={props.label}
      className={`${accountSecondaryButtonClass} w-fit ${props.entry != null ? "min-w-11 px-0" : ""}`} onClick={toggle}>
      {props.entry != null ? <Pencil aria-hidden="true" className="size-4" /> : <><MessageSquare aria-hidden="true" className="size-4 shrink-0" />
        {props.label}<ChevronDown aria-hidden="true" className={`size-4 ${expanded ? "rotate-180" : ""}`} /></>}
    </button>)}
    {opened && (!translation || expanded) && <div ref={editorRegion} hidden={!expanded} data-verse-action
      data-studio-expanded-editor={fullPanel ? "" : undefined}
      role="region"
      aria-label={translation ? "Translation editor" : props.entry == null ? "Add commentary editor" : fullPanel ? "Expanded commentary editor" : "Edit commentary editor"}
      aria-describedby={targetId}
      className={fullPanel ? "p-3 sm:p-4 [&>*]:mx-auto [&>*]:max-w-3xl" : undefined}
      onKeyDown={event => { if (fullPanel && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if(props.lockFullPanel) event.currentTarget.querySelector<HTMLButtonElement>("[data-studio-cancel]")?.click(); else setFullPanel(false); } }}>
      {fullPanel&&projectIdentity&&<div data-studio-expanded-project-context className="mb-1 min-w-0 md:hidden"><StudioProjectSwitcher/></div>}
      {props.composerHeader}
      <p id={targetId} className="mb-2 font-medium text-fg-secondary">For {props.targetReference}</p>
      <StudioEditorForm {...props} proposedTranslationName={proposedTranslationName} proposedFamilyChoice={proposedFamilyChoice} fullPanel={fullPanel} toggleFullPanel={() => setFullPanel(value => !value)}
        onResult={result} onCancel={translation || props.hideTrigger || fullPanel ? () => { setState(undefined); setOpened(false); close(); } : undefined} />
      {state && (!state.positionConflict || props.positionNeedsChoice) && <div className="my-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
    </div>}
  </div>;
}

function StudioEditorForm({ memoryProject, namedEdition, proposedTranslationName, proposedFamilyChoice, action, adminEditConfirmed, searchArticles, sources, verse, op, title, entry, document, value, style, end, endChoices, footnotes, edited, hideTrigger, fullPanel, translationBase, lockFullPanel, positionNeedsChoice, placement, draftScope, draftBaseline, translationDraftScope, translationRevision, toggleFullPanel, onResult, onCancel }:
  EditorProps & { fullPanel: boolean; toggleFullPanel: () => void; onResult: (result: StudioResult) => void; onCancel?: () => void }) {
  const translation = op === "translation";
  const refreshCommentary = useCommentaryRefresh();
  const [pending, transition] = useTransition();
  const submitting=useRef(false);
  const refocusFailedSave = useRef(false);
  const [noteType, setNoteType] = useState(style ?? "lemma");
  const [endVerse,setEndVerse] = useState(endChoices?.some(choice=>choice.value===end)?String(end):"");
  const commentaryLabel = useId();
  const advanced = useRef<HTMLDetailsElement>(null);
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
  const [draftVersion, touchDraft] = useState(0);
  const [commentaryOriginal,setCommentaryOriginal] = useState<string | null>(null);
  const [draftTitle,setDraftTitle]=useState(title??"");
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
  const [translationOriginal]=useState(()=>{if(!translationScope||!initialTranslation)return null;try{return packTranslationFootnotes(initialTranslation.document,initialTranslation.unlinked);}catch{return null;}});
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
    editorProps: { attributes: { role: "textbox", "aria-labelledby": commentaryLabel, "aria-multiline": "true", spellcheck: "true", dir: "auto",
      class: `${accountControlClass} min-h-32 py-3 [overflow-wrap:anywhere] ${translation ? "scripture-en whitespace-pre-wrap" : "[&_ul]:list-disc [&_ul]:ps-5 [&_p+p]:mt-2"}` } },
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
  }
  function restoreDraft() {
    if (!recovered || !editor || recovered.baseline !== draftBaseline) return;

    setDraftTitle(recovered.title);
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
  const metadataDirty = draftTitle !== (title??"") || noteType !== (style??"lemma") || (endChoices?endVerse:draftEnd) !== initialEnd;
  const commentaryDirty = !translation && Boolean(recovered || metadataDirty || (commentaryOriginal!==null && commentarySnapshot && JSON.stringify(commentarySnapshot)!==commentaryOriginal));
  const persistCommentary = () => {
    if (!localDraftScope || !localDraftBaseline || !draftReady || recovered || translation || !editor || editor.isDestroyed || commentaryClosed.current || submitting.current) return false;
    const storage = commentaryDraftStorage();
    if (!storage) return false;
    if (!commentaryDirty) {discardCommentaryDraft(storage,localDraftScope);return true;}
    const snapshot=commentarySnapshot;
    if(!snapshot)return false;
    try {
      const packed=packCommentaryFootnotes(snapshot.document,notes);
      return keepCommentaryDraft(storage,localDraftScope,{baseline:localDraftBaseline,title:snapshot.title,style:snapshot.style,end:snapshot.end,footnotes:packed.notes,document:packed.document});
    } catch { return false; }
  };
  const commentFlush=useRef(persistCommentary);
  useLayoutEffect(()=>{commentFlush.current=persistCommentary;});
  useLayoutEffect(()=>{
    if (!translation && (draftVersion || commentaryDirty) && !pending) commentFlush.current();
  },[translation,draftVersion,commentaryDirty,draftReady,notes,noteType,endVerse,prose,pending]);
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

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    if (adminEditConfirmed) data.set("adminEditConfirmed", "1");
    if(submitting.current || positionNeedsChoice || recovered || (localDraftScope && !draftReady) || (translation&&(translationBlocked||resetPending))) return;
    data.set("op", op);
    if (placement && !translation && entry == null) {
      data.set("placement","anchored");
      data.set("previous",placement.previous?.toString() ?? "");
      data.set("next",placement.next?.toString() ?? "");
    }
    setFootnoteError("");
    if (translation && translationBase) data.set("translationBase", translationBase);
    if(translation&&frozenNamedEdition){data.set("namedWorkId",String(frozenNamedEdition.workId));data.set("namedEditionId",frozenNamedEdition.editionId===null?"":String(frozenNamedEdition.editionId));if(proposedTranslationName)data.set("namedTranslationName",proposedTranslationName);if(proposedFamilyChoice!==undefined&&proposedTranslationName){data.set("familyMode",proposedFamilyChoice===null?"new":"reuse");if(proposedFamilyChoice){data.set("familyAnchor",String(proposedFamilyChoice.editionId));data.set("familyAnchorRevision",String(proposedFamilyChoice.editionRevision));data.set("familyId",proposedFamilyChoice.familyId===null?"":String(proposedFamilyChoice.familyId));data.set("familyRevision",String(proposedFamilyChoice.familyRevision));}}}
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
        const storage = commentaryDraftStorage();
        if (storage && localDraftScope && localDraftBaseline) keepCommentaryDraft(storage, localDraftScope, {
          baseline: localDraftBaseline, title: String(data.get("title") ?? ""),
          style: noteType, end: String(data.get("end") ?? ""), footnotes: packed.notes,
          document: packed.document,
        });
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
          if (!translation) commentaryClosed.current=true;
          if (localDraftScope && storage) discardCommentaryDraft(storage,localDraftScope);
          if(translationScope){translationClosed.current=true;clearTranslation();}
        }
        if (!translation && !result.ok) refocusFailedSave.current = true;
        onResult(result);
        if (result.ok) {
          if (refreshCommentary && !translation) {
            await refreshCommentary().catch(() => showActionToast("Saved. Reload this page to refresh the commentary.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } }));
          } else router.refresh();
        }
      } catch {
        if (!translation) refocusFailedSave.current = true;
        onResult({ ok: false, message: "The change could not be saved. Try again." });
      } finally {submitting.current=false;}
    });
  }

  function revealAdvanced(details: HTMLDetailsElement) {
    if (!details.open || !fullPanel) return;
    const scroller = details.closest<HTMLElement>("[data-studio-expanded-editor]");
    if (!scroller) return;
    // Reveal only inside the editor; scrolling the reader behind it would
    // lose the author's place. The actions stay in flow after these fields.
    const bounds = scroller.getBoundingClientRect();
    const fields = details.getBoundingClientRect();
    const toolbar = scroller.querySelector<HTMLElement>("[data-commentary-toolbar]");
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
          <p>{recovered.baseline === draftBaseline ? "An unsaved draft is available in this tab." : "The saved note changed. Review the older draft before using it."}</p>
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
      {translationStoreError&&<StatusNotice tone="warning">The latest translation draft could not be stored in this tab. Keep the editor open or copy your text.</StatusNotice>}
      <form data-dx-authoring-editor data-dx-commentary-editor={!translation||undefined} data-dx-authoring-dirty={translation ? (translationScope?translationDirty:undefined) : commentaryDirty} aria-busy={pending||resetPending||!translationReady} ref={formRef} onSubmit={submit} onChange={!translation ? () => touchDraft(value=>value+1) : undefined} className={translation || fullPanel ? "grid min-w-0 gap-3" : "mt-2 grid min-w-0 gap-3 rounded-2xl border border-border-strong bg-surface p-3"}>
        <fieldset disabled={pending || resetPending || Boolean(recovered)||translationBlocked} inert={Boolean(recovered)||translationBlocked||(!translation&&pending)} className="grid min-w-0 gap-3">
          {translation ? (
            <div className="grid min-w-0 gap-1">
              <div className="flex items-center justify-between gap-2">
                <span id={commentaryLabel} className="text-sm font-medium">English translation</span>{button}
              </div>
              {editor ? <EditorContent editor={editor} /> : <Skeleton className="h-32 w-full" />}
            </div>
          ) : <>
            <label className="grid gap-1 text-sm font-medium">Title
              <input ref={titleBox} name="title" spellCheck dir="auto" maxLength={200} value={draftTitle} onChange={event=>setDraftTitle(event.currentTarget.value)} required={noteType === "callout"}
                placeholder={noteType === "callout" ? "Required for callouts" : "Optional"} className={accountControlClass} />
            </label>
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-2">
              <span id={commentaryLabel} className="text-sm font-medium">Commentary</span>
              {editor && <WritingWordCount count={wordCount} />}
            </div>
            <div data-commentary-toolbar aria-label="Formatting controls" role="group" className={`sticky z-10 flex flex-wrap items-center gap-1 rounded-2xl bg-md-dialog p-1 ${fullPanel ? "top-0" : "top-16 md:top-4"}`}>
              {tools.map(({ label: name, icon: FormatIcon, active, toggle }) =>
                <button key={name} type="button" disabled={!editor} aria-label={name} aria-pressed={active ?? false} title={name}
                  className={`${accountSecondaryButtonClass} min-w-12 px-0 aria-pressed:bg-md-primary aria-pressed:text-md-on-primary`}
                  onMouseDown={event => event.preventDefault()} onClick={toggle}><FormatIcon aria-hidden="true" className="size-4" /></button>)}
              {button}
              {editor && searchArticles && <ArticleReferencePicker search={searchArticles}
                prepare={() => { const { from, to } = editor.state.selection; referenceSelection.current = { from, to }; }}
                insert={reference => {
                  const current = referenceSelection.current ?? editor.state.selection;
                  editor.chain().focus().insertContentAt(current, [
                    { type: "articleReference", attrs: reference }, { type: "text", text: " " },
                  ]).run();
                }} />}
              {editor && sources && <CitationInsert editor={editor} sources={sources} className={referenceIconButton} />}
              {!lockFullPanel && <button type="button" aria-label={expandLabel} title={expandLabel} aria-pressed={fullPanel}
                className={`${accountSecondaryButtonClass} ms-auto min-w-12 px-0`}
                onMouseDown={event => event.preventDefault()} onClick={toggleFullPanel}><ExpandIcon aria-hidden="true" className="size-4" /></button>}
            </div>
            {editor ? <EditorContent editor={editor} className={`min-w-0 ${fullPanel ? "[&_.tiptap]:min-h-[44dvh]" : ""}`} /> : <Skeleton className="h-32 w-full" />}
          </>}
          {list}
          {footnoteError && <StatusNotice tone="error">{footnoteError}</StatusNotice>}
          {!translation && <details ref={advanced} className="group" onToggle={event => revealAdvanced(event.currentTarget)}>
            <summary className={`${accountSecondaryButtonClass} w-fit cursor-pointer list-none [&::-webkit-details-marker]:hidden`}>
              <Settings aria-hidden="true" className="size-4" /> Advanced
              <ChevronDown aria-hidden="true" className="size-4 group-open:rotate-180" />
            </summary>
            <div className="mt-2 grid min-w-0 gap-2 rounded-xl bg-surface-elevated p-2 sm:grid-cols-2">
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
                  className={accountControlClass} onInvalid={() => { if (advanced.current) advanced.current.open = true; }} />
              </label>}
            </div>
          </details>}
          <div data-studio-editor-actions className={`flex flex-wrap gap-2 ${fullPanel ? "py-2" : ""}`}>
            <button type="submit" className={`${accountButtonClass} w-fit`} disabled={positionNeedsChoice || !editor || Boolean(localDraftScope && !draftReady)}>
              <Save aria-hidden="true" className="size-4" /> {pending ? "Saving…" : translation ? "Save translation" : "Save commentary"}
            </button>
            {onCancel && <button type="button" data-studio-cancel className={accountSecondaryButtonClass} onClick={async event => {
              if (submitting.current) return;
              if(translationScope&&translationDirty&&!await confirmDiscard({title:"Discard unsaved translation changes?",description:"The saved project translation is unchanged. This removes the unsaved draft from this tab.",action:"Discard draft",destructive:true},event.currentTarget))return;
              if(translationScope){translationClosed.current=true;clearTranslation();}
              if(!translation && commentaryDirty && !await confirmDiscard({title:"Discard unsaved commentary changes?",description:"Your saved commentary is unchanged. This removes the unsaved draft from this tab.",action:"Discard draft",destructive:true},event.currentTarget))return;
              if(!translation) commentaryClosed.current=true;
              dropDraft();
              onCancel();
            }}>
              <X aria-hidden="true" className="size-4" /> Cancel
            </button>}
          </div>
        </fieldset>
        {translation && memoryProject && <TranslationMemory project={memoryProject} verse={verse} disabled={!editor || pending || resetPending || translationBlocked} onUse={applyMemory} />}
      </form>
      {!translation && pending && <p role="status" className="text-sm text-fg-secondary">Saving commentary…</p>}
      {translation && edited && !translationBlocked && !pending && <StudioActionForm action={action} confirm={translationDirty?"Reset this verse to the base English translation and discard unsaved changes?":"Reset this verse to the base English translation?"} className="mt-2" onPendingChange={setResetPending} onSaved={translationScope?()=>{translationClosed.current=true;clearTranslation();onCancel?.();}:undefined}>
        <input type="hidden" name="op" value="reset-translation" />
        {translationBase && <input type="hidden" name="translationBase" value={translationBase} /> }
        {frozenNamedEdition&&<><input type="hidden" name="namedWorkId" value={frozenNamedEdition.workId}/><input type="hidden" name="namedEditionId" value={frozenNamedEdition.editionId??""}/></>}
        <input type="hidden" name="verse" value={verse} />
        {frozenRevision&&<><input type="hidden" name="translationRevision" value={frozenRevision.updatedAt??"absent"}/><input type="hidden" name="translationExpectedNotes" value={JSON.stringify(frozenRevision.notes)}/></>}
        <button type="submit" className={`${accountSecondaryButtonClass} w-fit`}>Reset to base English</button>
      </StudioActionForm>}
  </>;
  }
  return <><ManuscriptFootnoteControls editor={editor} disabled={pending || resetPending || Boolean(recovered)||translationBlocked}
    icon={<ReferenceToolContents kind="footnote" label="Add footnote" />} buttonClass={referenceIconButton} sources={sources}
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
