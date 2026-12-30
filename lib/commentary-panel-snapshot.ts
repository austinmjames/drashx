/** Semantic revisions are scoped to an authorized server panel's content and
 * permissions. A React element object can be recreated by an RSC response
 * without any underlying data change, so object identity is not a revision. */
export type PanelRevisionLink={baseline:string;revision:string};
export function panelOverrideApplies(entry:PanelRevisionLink,current:string|undefined){
 return Boolean(current)&&entry.baseline===current&&entry.revision!==current;
}
export function panelRefreshDisposition(baseline:string,current:string|undefined,received:string){
 if(current===received)return "authoritative" as const;
 if(current===baseline)return "apply" as const;
 return "stale" as const;
}
export function prunePanelOverrides<T extends PanelRevisionLink>(before:Record<string,T>,revisions:Readonly<Record<string,string>>):Record<string,T>{
 const kept=Object.entries(before).filter(([id,entry])=>panelOverrideApplies(entry,revisions[id]));
 return kept.length===Object.keys(before).length?before:Object.fromEntries(kept);
}

/** A second mutation can return the original server snapshot (e.g. add then
 * delete before a page refresh). Remove the previous local override when the
 * authoritative snapshot already matches the new server response. */
export function clearPanelOverride<T>(before:Record<string,T>,id:string):Record<string,T>{
 if(!Object.hasOwn(before,id))return before;
 const next={...before};delete next[id];return next;
}
