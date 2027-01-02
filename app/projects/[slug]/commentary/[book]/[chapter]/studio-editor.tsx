"use client";
import { editorCardClass } from "@/app/components/editor-chrome";
import { StudioProjectTitle,StudioProjectSwitcher } from "@/app/components/studio-project-title";
import { TranslationEditAffordance } from "./translation-edit-affordance";
import { originalNamedTranslationLabel,type NamedProjectTranslation,type NamedTranslationMetadata } from "@/lib/named-project-translations";
import { TranslationLockDialog } from "./translation-lock-dialog";
import type { ProjectTranslationBase } from "@/lib/project-translation-base";

import { ChevronDown,MessageSquare,Pencil } from "lucide-react";
import { useContext,useEffect,useId,useLayoutEffect,useRef,useState,type ReactNode } from "react";
import { announceTranslationCoverage } from "@/lib/reader-coverage";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { Skeleton } from "@/app/components/skeleton";
import { showActionToast } from "@/app/components/action-toast";
import { isolateWritingPane } from "@/lib/focus-writing";
import { StatusNotice } from "@/app/components/status-notice";
import type { TranslationDraftScope } from "@/lib/translation-draft";
import type { CommentaryDraftScope } from "@/lib/commentary-draft";
import type { StudioFootnote } from "@/lib/studio-document";
import type { ProjectSources } from "@/app/components/citation-insert";
import type { CommentaryPlacement } from "@/lib/commentary-placement";
import type { CommentaryNode } from "@/lib/commentary-document";
import type { findCommentaryArticles } from "./article-reference-actions";
import type { StudioResult } from "./studio-actions";

import { onDemand } from "@/app/components/on-demand";
import type { StudioAction } from "./studio-action-form";
import type { TranslationFamilyEdition } from "@/lib/project-translation-families";

type TranslationRevision={updatedAt:string|null;notes:StudioFootnote[];baseline:string};
export type EditorProps = {/** The project whose earlier wording may be offered while translating. */ memoryProject?:string; sources?:ProjectSources; namedEdition?:NamedProjectTranslation; familyChoices?:TranslationFamilyEdition[]; proposedFamilyChoice?:TranslationFamilyEdition|null; suggestedTranslationName?:string; proposedTranslationName?:string; proposedTranslationMetadata?:NamedTranslationMetadata; translationDraftScope?:TranslationDraftScope;translationRevision?:TranslationRevision;draftScope?: CommentaryDraftScope; draftBaseline?: string; adminEditConfirmed?: boolean; translationBase?: ProjectTranslationBase; firstEditEdition?: string; action: StudioAction; searchArticles?: (query:string) => ReturnType<typeof findCommentaryArticles>; verse: number; op: "translation" | "commentary"; title?: string;
  entry?: number; document?: CommentaryNode; value?: string; style?: string; end?: number; endChoices?: {value: number; label: string}[];
  /** Send the wording to whoever can change the entry instead of saving it. `seen` identifies the wording it started from. */ suggestion?: { seen: string };
  footnotes: StudioFootnote[]; label: string; targetReference: string; open?: boolean; edited?: boolean; hideTrigger?: boolean; lockFullPanel?: boolean; placement?: CommentaryPlacement; positionNeedsChoice?: boolean; composerHeader?: ReactNode; onPositionConflict?: () => void; onDismiss?: (result?: StudioResult) => void };

/** The rich-text editor is most of this page's code, and most readers never open it. */
const { warm: warmStudioEditor, Part: Form } = onDemand(() => import("./studio-editor-form").then(module => module.StudioEditorForm), "The editor could not be loaded.");
export { warmStudioEditor };

export function StudioEditor({ children, ...props }: EditorProps & { children?: ReactNode }) {
  const projectIdentity=useContext(StudioProjectTitle);
  const naming=props.namedEdition?.editionId===null?props.namedEdition:undefined;
  const requiresConfirmation = props.op === "translation" && Boolean(props.firstEditEdition||naming);
  const [proposedTranslationName,setProposedTranslationName]=useState<string>();
  const [proposedTranslationMetadata,setProposedTranslationMetadata]=useState<NamedTranslationMetadata>();
  const [proposedFamilyChoice,setProposedFamilyChoice]=useState<TranslationFamilyEdition|null|undefined>();
  const [confirmLock,setConfirmLock] = useState(Boolean(props.open && requiresConfirmation));
  const rootRef = useRef<HTMLDivElement>(null);
  const editorRegion = useRef<HTMLDivElement>(null);
  const [expanded, setExpanded] = useState(Boolean(props.open && !requiresConfirmation));
  const [opened, setOpened] = useState(Boolean(props.open && !requiresConfirmation));
  const [fullPanel, setFullPanel] = useState(Boolean(props.open && props.lockFullPanel));
  const [state, setState] = useState<StudioResult>();
  const trigger = useRef<HTMLButtonElement>(null);
  const notice = useRef<HTMLDivElement>(null);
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

  // One message, in the editor, wherever the reader has scrolled.
  useEffect(() => { if (state) notice.current?.scrollIntoView({ block: "nearest" }); }, [state]);

  function result(value: StudioResult) {
    if (value.ok) {
      announceTranslationCoverage(value.translationCoverage);
      showActionToast(value.message);
      setState(undefined);
      setOpened(false);
      close(value);
    } else {setState(value);if(value.positionConflict) props.onPositionConflict?.();}
  }

  const cancel = translation || props.hideTrigger || fullPanel ? () => { setState(undefined); setOpened(false); close(); } : undefined;

  return <div ref={rootRef} className="min-w-0" onPointerDownCapture={translation ? warmStudioEditor : undefined} onFocusCapture={translation ? warmStudioEditor : undefined}>
    {confirmLock && requiresConfirmation && <TranslationLockDialog edition={props.firstEditEdition} naming={naming?{category:naming.workTitle,original:originalNamedTranslationLabel(naming),initial:proposedTranslationName??props.suggestedTranslationName??"My "+naming.workTitle+" translation",familyChoices:props.familyChoices,metadataAvailable:naming.metadataAvailable,initialMetadata:proposedTranslationMetadata}:undefined}
      onCancel={() => {setConfirmLock(false);requestAnimationFrame(() => trigger.current?.focus());}}
      onContinue={(name,choice,metadata) => {setProposedTranslationName(name);setProposedFamilyChoice(choice);setProposedTranslationMetadata(metadata);setConfirmLock(false);setState(undefined);setOpened(true);setExpanded(true);}} />}
    {!props.hideTrigger && (translation ? !expanded && <TranslationEditAffordance label={props.label} action={props.suggestion?"Suggest":undefined} onEdit={toggle} triggerRef={trigger}>{children}</TranslationEditAffordance> : <button type="button" aria-expanded={expanded} aria-label={props.label} title={props.label}
      className={`${accountSecondaryButtonClass} w-fit ${props.entry != null ? "min-w-11 px-0" : ""}`} onClick={toggle}>
      {props.entry != null ? <Pencil aria-hidden="true" className="size-4" /> : <><MessageSquare aria-hidden="true" className="size-4 shrink-0" />
        {props.label}<ChevronDown aria-hidden="true" className={`size-4 ${expanded ? "rotate-180" : ""}`} /></>}
    </button>)}
    {opened && (!translation || expanded) && <div ref={editorRegion} hidden={!expanded} data-verse-action
      data-studio-expanded-editor={fullPanel ? "" : undefined}
      role="region"
      aria-label={props.suggestion ? "Suggest an edit editor" : translation ? "Translation editor" : props.entry == null ? "Add commentary editor" : fullPanel ? "Expanded commentary editor" : "Edit commentary editor"}
      aria-describedby={targetId}
      className={fullPanel ? "p-3 sm:p-4 [&>*]:mx-auto [&>*]:max-w-3xl" : undefined}
      onKeyDown={event => { if (fullPanel && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); if(props.lockFullPanel) event.currentTarget.querySelector<HTMLButtonElement>("[data-studio-cancel]")?.click(); else setFullPanel(false); } }}>
      {fullPanel&&projectIdentity&&<div data-studio-expanded-project-context className="mb-1 min-w-0 md:hidden"><StudioProjectSwitcher/></div>}
      <p id={targetId} className={fullPanel ? "mb-2 font-semibold" : "sr-only"}>{props.targetReference}</p>
      {props.composerHeader}
      <Form fallback={<div role="status" className={editorCardClass}><span className="sr-only">Opening the editor…</span><Skeleton className="m-3 h-44" /></div>}
        onLeave={cancel}
        {...props} proposedTranslationName={proposedTranslationName} proposedTranslationMetadata={proposedTranslationMetadata} proposedFamilyChoice={proposedFamilyChoice} fullPanel={fullPanel} toggleFullPanel={() => setFullPanel(value => !value)}
        onResult={result} onCancel={cancel} />
      {state && (!state.positionConflict || props.positionNeedsChoice) && <div ref={notice} className="my-2"><StatusNotice tone="error">{state.message}</StatusNotice></div>}
    </div>}
  </div>;
}
