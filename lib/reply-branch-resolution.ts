import { groupReplyThreads,type ThreadGroup,type ThreadReply } from "./reply-thread";

export type ResolutionReply = ThreadReply & { resolvedAt: string | null };
export type ResolvedBranch<T extends ResolutionReply> = { anchor: T; replies: T[]; rootId: number };
export type ResolutionPartition<T extends ResolutionReply> = { unresolved: ThreadGroup<T>[]; resolved: ResolvedBranch<T>[]; effective: Map<number,number|null> };
const compare=(left:ThreadReply,right:ThreadReply)=>Date.parse(left.createdAt)-Date.parse(right.createdAt)||left.id-right.id;

/** Resolved ancestors take precedence over any descendant's stored status.
 * Structural validation is shared with the original thread grouper. Only
 * already-authorized rows are inspected; no recursive stack or status writes.
 */
export function partitionReplyResolution<T extends ResolutionReply>(discussionId:number,rows:readonly T[]):ResolutionPartition<T> {
 const groups=groupReplyThreads(discussionId,rows);
 const unresolved:ThreadGroup<T>[]=[],resolved:ResolvedBranch<T>[]=[],effective=new Map<number,number|null>();
 for(const group of groups){
  const ordered=[...(group.root?[group.root]:[]),...group.replies];
  const indexed=new Map(ordered.map(row=>[row.id,row]));
  for(const row of ordered){
   if(effective.has(row.id))continue;
   const chain:T[]=[];let current:T|undefined=row;let ancestor:number|null=null;
   while(current){
    if(effective.has(current.id)){ancestor=effective.get(current.id)??null;break;}
    chain.push(current);
    if(current.parentId===null){break;}
    // A missing intermediary retains a known root's scope. A deleted root
    // has no resolution to infer, and retained descendants keep their own.
    current=indexed.get(current.parentId)??(group.root&&group.root.id!==current.id?group.root:undefined);
   }
   for(let i=chain.length-1;i>=0;i--){const node=chain[i];if(ancestor===null&&node.resolvedAt!==null)ancestor=node.id;effective.set(node.id,ancestor);}
  }
  const active=group.replies.filter(row=>effective.get(row.id)===null);
  const root=group.root&&effective.get(group.root.id)===null?group.root:null;
  if(root||active.length)unresolved.push({rootId:group.rootId,root,replies:active});
  const buckets=new Map<number,ResolvedBranch<T>>();
  for(const row of ordered){
   const anchorId=effective.get(row.id);if(anchorId==null)continue;
   const anchor=indexed.get(anchorId);if(!anchor)continue;
   const branch=buckets.get(anchorId)??{anchor,replies:[],rootId:group.rootId};
   if(row.id!==anchorId)branch.replies.push(row);buckets.set(anchorId,branch);
  }
  for(const branch of buckets.values()){branch.replies.sort(compare);resolved.push(branch);}
 }
 resolved.sort((a,b)=>compare(a.anchor,b.anchor));
 return {unresolved,resolved,effective};
}
