/** A flat display of nested replies. Structural identities are server-derived. */
export type ThreadReply = {
  id: number;
  discussionId: number;
  parentId: number | null;
  rootId: number | null;
  createdAt: string;
};

export type ThreadGroup<T extends ThreadReply> = {
  rootId: number;
  root: T | null;
  replies: T[];
};

function positiveId(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function byCreation<T extends ThreadReply>(left:T,right:T) {
  return Date.parse(left.createdAt)-Date.parse(right.createdAt) || left.id-right.id;
}

/**
 * Group only rows from the already-authorized discussion. Missing parents/roots
 * represent removed replies, never a reason to drop someone else's content.
 * Contradictory present ancestry fails closed rather than grouping across notes.
 */
export function groupReplyThreads<T extends ThreadReply>(discussionId:number, rows:readonly T[]):ThreadGroup<T>[] {
  if(!positiveId(discussionId))return [];
  const lookup = new Map<number,T>();
  const duplicateIds = new Set<number>();
  const foreignIds = new Set<number>();
  for(const row of rows){
    if(row.discussionId!==discussionId){if(positiveId(row.id))foreignIds.add(row.id);continue;}
    if(!positiveId(row.id)||!Number.isFinite(Date.parse(row.createdAt)))continue;
    if(lookup.has(row.id))duplicateIds.add(row.id);
    else lookup.set(row.id,row);
  }
  for(const id of foreignIds)if(lookup.has(id))duplicateIds.add(id);
  for(const id of duplicateIds)lookup.delete(id);
  const groups=new Map<number,ThreadGroup<T>>();
  const bad=new Set<number>();
  for(const row of lookup.values()){
    const root=row.rootId,parent=row.parentId;
    if((root===null)!==(parent===null)||root===row.id||parent===row.id||
      (root!==null&&(!positiveId(root)||!positiveId(parent)||duplicateIds.has(root)||duplicateIds.has(parent)||foreignIds.has(root)||foreignIds.has(parent)))){
      bad.add(row.id);continue;
    }
    if(root!==null&&parent!==null){
      const rootRow=lookup.get(root),parentRow=lookup.get(parent);
      if((rootRow&&(rootRow.rootId!==null||rootRow.parentId!==null))||
         (parentRow&&((parentRow.rootId??parentRow.id)!==root))){
        bad.add(row.id);continue;
      }
    }
  }

  // Validate ancestry once per row, iteratively: no recursive stack or
  // quadratic re-traversal for long reply chains. A disappeared parent
  // terminates a valid chain; a contradictory existing one does not.
  const valid=new Map<number,boolean>();
  for(const row of lookup.values()){
    if(valid.has(row.id))continue;
    const chain:number[]=[];
    const visiting=new Set<number>();
    let current:T|undefined=row;
    let ok=true;
    while(current){
      if(bad.has(current.id)||(current.rootId!==null&&bad.has(current.rootId))){ok=false;break;}
      const earlier=valid.get(current.id);
      if(earlier!==undefined){ok=earlier;break;}
      if(visiting.has(current.id)){ok=false;break;}
      chain.push(current.id);visiting.add(current.id);
      current=current.parentId===null?undefined:lookup.get(current.parentId);
    }
    for(const id of chain)valid.set(id,ok);
    if(!ok)valid.set(row.id,false);
  }
  for(const row of lookup.values()){
    if(valid.get(row.id)!==true)continue;
    const rootId=row.rootId??row.id;
    const group=groups.get(rootId)??{rootId,root:null,replies:[]};
    if(row.rootId===null)group.root=row;
    else group.replies.push(row);
    groups.set(rootId,group);
  }
  const result=[...groups.values()];
  for(const group of result)group.replies.sort(byCreation);
  return result.sort((a,b)=>byCreation(a.root??a.replies[0],b.root??b.replies[0])||a.rootId-b.rootId);
}

/** Derive the recipient from a visible immediate parent, never the root. */
export function immediateReplyRecipient(authorId:string, parentAuthorId:string|null, activeMemberIds:ReadonlySet<string>) {
  return parentAuthorId&&parentAuthorId!==authorId&&activeMemberIds.has(parentAuthorId)?parentAuthorId:null;
}

/** Direct and explicit mention recipients share one notification per reply. */
export function replyNotificationRecipients(authorId:string, directRecipient:string|null, mentionedIds:readonly string[], activeMemberIds:ReadonlySet<string>) {
  return [...new Set([directRecipient,...mentionedIds].filter((id):id is string=>typeof id==="string"&&id!==authorId&&activeMemberIds.has(id)))];
}
