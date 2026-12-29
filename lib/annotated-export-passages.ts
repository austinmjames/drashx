/** Merge only overlapping annotated ranges. Adjacent independent notes remain
 * separate quotations. An unknown/reversed end never expands a passage. */
export function annotatedPassageIds(orderedIds: readonly number[], notes: readonly {verse_id:number;end_verse_id?:number|null}[]): Map<number,number> {
  const position=new Map(orderedIds.map((id,index)=>[id,index]));
  const intervals=notes.flatMap(note=>{
    const start=position.get(note.verse_id);
    if(start===undefined)return [];
    const end=note.end_verse_id==null?start:position.get(note.end_verse_id)??start;
    return [{start,end:Math.max(start,end)}];
  }).sort((a,b)=>a.start-b.start||a.end-b.end);
  const merged:typeof intervals=[];
  for(const interval of intervals){
    const last=merged.at(-1);
    if(last&&interval.start<=last.end)last.end=Math.max(last.end,interval.end);
    else merged.push({...interval});
  }
  const groups=new Map<number,number>();
  for(const {start,end} of merged)for(let i=start;i<=end;i++)groups.set(orderedIds[i],orderedIds[start]);
  return groups;
}
