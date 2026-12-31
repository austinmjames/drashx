"use client";

import type { ProjectSources } from "@/app/components/citation-insert";
import { AddAction } from "@/app/components/action-button";

import { ArrowDown, ArrowUp, Plus } from "lucide-react";
import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState, Fragment, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { SelectMenu } from "@/app/components/select-menu";
import { commentaryGaps, placementKey, placementLabel, type CommentaryPlacement } from "@/lib/commentary-placement";
import type { findCommentaryArticles } from "./article-reference-actions";
import { useCommentaryRefresh } from "./commentary-refresh";
import { StudioEditor, warmStudioEditor } from "./studio-editor";
import { useWarmOnUse } from "@/app/components/on-demand";
import { showActionToast } from "@/app/components/action-toast";
import { consistentOrder } from "@/lib/commentary-order-realtime";
import { useLiveCommentaryOrder } from "./order-live";
import type { StudioResult } from "./studio-actions";

type Step = -1 | 1;
const OrderContext = createContext<{ ids: number[]; saving: boolean; move: (id: number, step: Step) => void } | null>(null);

function CommentaryInsertButton({ index, count, placement, saving, onInsert }: {
  index: number; count: number; placement: CommentaryPlacement; saving: boolean;
  onInsert: (placement: CommentaryPlacement, target: HTMLButtonElement) => void;
}) {
  const label = placementLabel(index, count);
  return <div data-commentary-gap className="flex h-11 items-center justify-center md:h-6">
    <button type="button" title={label} aria-label={label} data-commentary-insert={placementKey(placement)}
      disabled={saving} onClick={event => onInsert(placement, event.currentTarget)}
      className="group dx-commentary-gap-action relative z-[1] inline-flex size-11 shrink-0 items-center justify-center rounded-full text-fg-primary focus-visible:outline-2 focus-visible:outline-focus-ring disabled:opacity-50">
      <span className="inline-flex size-6 items-center justify-center rounded-full border border-border-strong bg-surface-elevated transition-colors motion-reduce:transition-none group-hover:bg-md-secondary-container">
        <Plus aria-hidden="true" className="size-3.5" />
      </span>
    </button>
  </div>;
}

/** A verse's notes in order. Someone who can add also gets the verse heading here, with Add commentary beside it (#721). */
export function CommentaryOrder({ empty, items, verse, targetReference, canEdit, canAdd = canEdit, endChoices, action, readOrder, searchArticles, sources, draftIdentity }: {
  /** Shown under the heading while there are no notes. */
  empty?: ReactNode;
  draftIdentity?: {accountId:string;projectId:number};
  sources?: ProjectSources;
  searchArticles?: (query:string) => ReturnType<typeof findCommentaryArticles>;
  items: { id: number; content: ReactNode }[]; verse: number; targetReference: string; canEdit: boolean; canAdd?: boolean; endChoices?: {value:number; label:string}[]; action: (form: FormData) => Promise<StudioResult>; readOrder: () => Promise<number[] | null>;
}) {
  const [local, setLocal] = useState<{ base: string; ids: number[] }>();
  const [saving, setSaving] = useState(false);
  const [draft, setDraft] = useState<CommentaryPlacement>();
  const [positionNeedsChoice, setPositionNeedsChoice] = useState(false);
  const origin = useRef<HTMLButtonElement>(null);
  const listPosition = useRef<{ surface: HTMLElement; top: number }>(null);
  const positionChoice = useRef<HTMLDivElement>(null);
  const savedId = useRef<number | undefined>(undefined);
  const pending = useRef(false);
  const list = useRef<HTMLDivElement>(null), add = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const refreshCommentary = useCommentaryRefresh();
  const original = items.map(item => item.id);
  const signature = original.join(",");
  const ids = local?.base === signature ? local.ids : original;
  const byId = new Map(items.map(item => [item.id, item.content]));
  useWarmOnUse(warmStudioEditor, canEdit);
  const gaps = commentaryGaps(ids);
  const activeGap = draft ? gaps.findIndex(gap => placementKey(gap) === placementKey(draft)) : -1;
  const needsChoice = Boolean(draft && (positionNeedsChoice || activeGap < 0));
  const composing = Boolean(draft);

  useLayoutEffect(() => {
    const position = listPosition.current;
    if (!position) return;
    // The full editor is positioned against this scroll container. Locking
    // its overflow does not reset a list that has already been scrolled.
    position.surface.scrollTo({ top: composing ? 0 : position.top, behavior: "instant" });
    if (!composing) listPosition.current = null;
  }, [composing]);

  useLayoutEffect(() => {
    if (!needsChoice) return;
    // A conflict can arrive while React is committing the asynchronous
    // save and refreshing the pane. Focus after the choice is rendered and
    // after the current focus restoration settles, but never on every render.
    const focusChoice=()=>{
      const controls=positionChoice.current?.querySelectorAll<HTMLElement>("button[role=combobox],select");
      Array.from(controls??[]).find(control=>control.getClientRects().length>0)?.focus({preventScroll:true});
    };
    focusChoice();
    let second=0;
    const first=requestAnimationFrame(()=>{second=requestAnimationFrame(()=>{
      if(!positionChoice.current?.contains(document.activeElement))focusChoice();
    });});
    return()=>{cancelAnimationFrame(first);cancelAnimationFrame(second);};
  }, [needsChoice]);

  useEffect(() => {
    if (savedId.current == null) return;
    const target = list.current?.querySelector<HTMLElement>(`#commentary-${savedId.current}`);
    if (!target) return;
    savedId.current = undefined;
    target.focus({ preventScroll: true });
    // scrollIntoView() also scrolls ancestor viewports, including the reader
    // behind the mobile sheet. Reveal the saved note in this pane only.
    const surface = target.closest<HTMLElement>(".studio-commentary-surface");
    if (!surface) return;
    const bounds = surface.getBoundingClientRect();
    const targetBounds = target.getBoundingClientRect();
    const sticky = surface.querySelector<HTMLElement>(":scope > div > div.sticky");
    const start = Math.max(bounds.top, sticky?.getBoundingClientRect().bottom ?? bounds.top);
    if (targetBounds.top < start || targetBounds.bottom > bounds.bottom) {
      surface.scrollBy({ top: targetBounds.top - start, behavior: "instant" });
    }
  }, [signature]);

  function addAt(placement: CommentaryPlacement, button: HTMLButtonElement) {
    origin.current = button;
    const surface = button.closest<HTMLElement>(".studio-commentary-surface");
    listPosition.current = surface ? { surface, top: surface.scrollTop } : null;
    setPositionNeedsChoice(false);
    setDraft(placement);
  }

  function finish(result?: StudioResult) {
    if (result?.commentaryId) savedId.current = result.commentaryId;
    setDraft(undefined);
    requestAnimationFrame(() => {
      if (document.activeElement === document.body) {
        const original = origin.current;
        if (original?.isConnected) original.focus({ preventScroll: true });
        else add.current?.focus({ preventScroll: true });
      }
    });
  }

  const subscribe = useLiveCommentaryOrder();
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    let active = true;
    let generation = 0;
    const unsubscribe = subscribe(changedVerse => {
      if (changedVerse !== null && changedVerse !== verse) return;
      if (timer !== undefined) clearTimeout(timer);
      const request = ++generation;
      async function reconcile() {
        if (!active || request !== generation) return;
        if (pending.current) { timer = setTimeout(reconcile, 200); return; }
        try {
          const order = await readOrder();
          if (!active || request !== generation || pending.current || !order
            || !consistentOrder(signature ? signature.split(",").map(Number) : [], order)) return;
          setLocal({ base: signature, ids: order });
        } catch { /* The visible list still works on disconnect or expired membership. */ }
      }
      timer = setTimeout(reconcile, 200);
    });
    return () => {
      active = false;
      if (timer !== undefined) clearTimeout(timer);
      unsubscribe();
    };
  }, [readOrder, signature, subscribe, verse]);

  async function move(id: number, step: Step) {
    const index = ids.indexOf(id), target = index + step;
    if (!canEdit || pending.current || index < 0 || ids[target] === undefined) return;
    const card = list.current?.querySelector(`[data-commentary-order-item="${id}"]`);
    const focused = card?.contains(document.activeElement);
    const next = ids.slice();
    [next[index], next[target]] = [next[target], next[index]];
    function restoreFocus() {
      if (!focused) return;
      requestAnimationFrame(() => {
        if (!card?.isConnected || (document.activeElement !== document.body && !card.contains(document.activeElement))) return;
        const enabled = (delta: number) => card.querySelector<HTMLButtonElement>(`[data-commentary-move="${delta}"]:not(:disabled)`);
        const button = enabled(step) ?? enabled(-step);
        button?.focus({ preventScroll: true });
        button?.scrollIntoView({ block: "nearest" });
      });
    }
    pending.current = true;
    setSaving(true);
    setLocal({ base: signature, ids: next });
    restoreFocus();
    const form = new FormData();
    form.set("op", "move");
    form.set("entry", String(id));
    form.set("verse", String(verse));
    form.set("delta", String(step));
    try {
      const result = await action(form);
      if (!result.ok) {
        setLocal(undefined);
        restoreFocus();
        showActionToast(result.message, "error");
        return;
      }
      showActionToast(result.message);
      if (refreshCommentary) await refreshCommentary().catch(() => showActionToast("Saved. Reload this page to refresh the commentary.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } }));
      else router.refresh();
    } catch {
      setLocal(undefined);
      restoreFocus();
      showActionToast("Commentary order couldn’t be saved.", "error");
    } finally { pending.current = false; setSaving(false); }
  }
  return <OrderContext.Provider value={canEdit && ids.length > 1 ? { ids, saving, move } : null}>
    {canAdd && <><div data-commentary-heading className="flex min-w-0 flex-wrap items-center justify-between gap-x-2">
      <h2 className="min-w-0 font-display text-xl font-semibold wrap-anywhere">{targetReference}</h2>
      <AddAction ref={add} inert={Boolean(draft)} data-commentary-add title={ids.length ? "Add a note after the existing commentary" : undefined}
        label="Add commentary" className="ms-auto shrink-0" disabled={saving} onClick={event => addAt(gaps[ids.length], event.currentTarget)}/>
    </div>{empty}</>}
    <div ref={list} inert={Boolean(draft)} role="group" aria-label="Commentary notes" aria-busy={saving} className={canAdd ? "grid min-w-0" : "grid min-w-0 gap-3"}>
      {canAdd && ids.length > 0 && <CommentaryInsertButton index={0} count={ids.length} placement={gaps[0]} saving={saving} onInsert={addAt} />}
      {ids.map((id, index) => <Fragment key={id}>
        <div data-commentary-order-item={id} className="min-w-0">{byId.get(id)}</div>
        {canAdd && <CommentaryInsertButton index={index + 1} count={ids.length} placement={gaps[index + 1]} saving={saving} onInsert={addAt} />}
      </Fragment>)}
    </div>
    {draft && <StudioEditor key={verse} draftScope={draftIdentity ? {...draftIdentity,verseId:verse,entryId:null} : undefined} draftBaseline="new-note" action={action} op="commentary" targetReference={targetReference} searchArticles={searchArticles} sources={sources} endChoices={endChoices} verse={verse} footnotes={[]} label="Add commentary"
      open hideTrigger lockFullPanel placement={draft} positionNeedsChoice={needsChoice} onDismiss={finish}
      onPositionConflict={() => {
        setPositionNeedsChoice(true);
        if (refreshCommentary) void refreshCommentary().catch(() => showActionToast("Couldn’t update the order. Try again.", "error", { action: { label: "Retry", onClick: () => { void refreshCommentary().catch(() => showActionToast("Couldn’t update the order. Reload to refresh.", "error", { action: { label: "Reload", onClick: () => window.location.reload() } })); } } }));
        else router.refresh();
      }}
      composerHeader={(needsChoice || activeGap < ids.length) && <div className="mb-2 grid gap-2">
        {needsChoice ? <div ref={positionChoice} className="grid gap-1 text-sm font-medium"><span>Choose a new position</span>
          <SelectMenu label="Choose a new position" fullWidth placeholder="Choose a position" value="" options={gaps.map((gap,index)=>({value:placementKey(gap),label:placementLabel(index,ids.length)}))}
            onChange={value=>{const chosen=gaps.find(gap=>placementKey(gap)===value);if(chosen){setDraft(chosen);setPositionNeedsChoice(false);}}}/>
        </div> : <p className="text-sm text-fg-secondary">{placementLabel(activeGap, ids.length).replace("Add commentary ", "Insert ")}</p>}
      </div>} />}
  </OrderContext.Provider>;
}

/** On the card, or as rows in its options menu. The tablet panel is too narrow for both a name and these buttons. */
export function CommentaryMoveButtons({ id, menu, className = "" }: { id: number; menu?: { className: string; onMove: () => void }; className?: string }) {
  const order = useContext(OrderContext);
  if (!order) return null;
  const index = order.ids.indexOf(id);
  return ([-1, 1] as const).map(step => {
    const Icon = step === -1 ? ArrowUp : ArrowDown;
    const label = step === -1 ? "Move commentary up" : "Move commentary down";
    const boundary = order.ids[index + step] === undefined;
    return <button key={step} type="button" title={label} aria-label={label} data-commentary-move={step}
      disabled={boundary} aria-disabled={boundary || order.saving}
      className={menu ? `${menu.className} disabled:opacity-50` : `inline-flex size-11 items-center justify-center rounded-full text-fg-secondary-elevated hover:enabled:bg-md-surface-high focus-visible:outline-2 focus-visible:outline-focus-ring aria-disabled:opacity-50 ${className}`}
      onClick={() => { menu?.onMove(); order.move(id, step); }}><Icon aria-hidden="true" className="size-4" />{menu && (step === -1 ? "Move up" : "Move down")}</button>;
  });
}
