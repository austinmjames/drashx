import { applyReplacements,findReplacements,type ReplaceMatch,type ReplaceOptions } from './find-replace';
import {normalizeStudioDocument} from './studio-document';
import {normalizeIntroDocument} from './chapter-intro-document';
export type ReplaceKind='translation'|'commentary'|'article';
export type ReplaceScope=ReplaceKind|'all';
export type StoredReplaceRow={kind:ReplaceKind;id:number;book_id:number;place:string;book_slug:string;chapter:number|null;verse:number|null;record:Record<string,unknown>};
export type LocatedMatch=ReplaceMatch&{field:string;path:number[];context:string};
type Node={type:string;text?:string;content?:Node[];[key:string]:unknown};
export function rowMatches(row:StoredReplaceRow,query:string,replacement:string,options:ReplaceOptions):LocatedMatch[]{
 const matches:LocatedMatch[]=[];
 function append(field:string,path:number[],text:string,legacy=false){
  for(const m of findReplacements(text,query,replacement,options)){
   // Existing literal Markdown delimiters are not prose. Do not replace across them.
   if(legacy&&(/[\*_`\[\]<>]/u.test(m.before)||/[\*_`\[\]<>]/u.test(m.after)))continue;
   matches.push({...m,field,path,context:text.slice(Math.max(0,m.start-45),Math.min(text.length,m.end+45))});
  }
 }
 for(const field of (row.kind==='translation'?[]:row.kind==='commentary'?['title','lemma']:['title'])){
  const value=row.record[field];if(typeof value==='string')append(field,[],value);
 }
 const doc=row.record.body_doc as Node|null|undefined;
 if(doc&&row.kind!=='translation'){
  function walk(n:Node,path:number[]){
   if(n.type==='text'&&typeof n.text==='string')append('body_doc',path,n.text);
   else if(Array.isArray(n.content))n.content.forEach((c,i)=>walk(c,[...path,i]));
  }walk(doc,[]);
 }else if(typeof row.record.body==='string')append('body',[],row.record.body,row.kind!=='translation');
 return matches;
}
export function replaceRow(row:StoredReplaceRow,matches:LocatedMatch[]):Record<string,unknown>{
 const next=structuredClone(row.record),groups=new Map<string,LocatedMatch[]>();
 for(const m of matches){const key=`${m.field}:${m.path.join('.')}`;groups.set(key,[...(groups.get(key)??[]),m]);}
 for(const group of groups.values()){
  const {field,path}=group[0];
  if(field==='body_doc'){
   let node=next.body_doc as Node;for(const i of path)node=node.content![i];
   if(typeof node.text!=='string')throw Error('Unrecognized document span');
   node.text=applyReplacements(node.text,group);
   if(!node.text)throw Error('Cannot empty an entire formatted span. Use the editor for that change.');
  }else if(typeof next[field]==='string')next[field]=applyReplacements(next[field] as string,group);
  else throw Error('Unrecognized field');
 }
 if(groups.size&&matches.some(m=>m.field==='body_doc')){
  const normalized=row.kind==='article'?normalizeIntroDocument(JSON.stringify(next.body_doc)):normalizeStudioDocument(JSON.stringify(next.body_doc));
  if(!normalized)throw Error('Replacement would leave an invalid document');
  // Keep the original structured tree exactly, with only selected text changed.
  next.body=normalized.body;
 }
 if(typeof next.body!=='string'||!next.body.trim())throw Error('Replacement would empty a manuscript record');
 if(row.kind!=='translation'&&next.title!==null&&typeof next.title==='string'&&!next.title.trim())throw Error('Replacement would empty a title');
 return next;
}
