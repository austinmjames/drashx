export type ScopeNode={key:string;parent:string|null;title:string;ids:number[];total:number;covered:number;translation:string|null};
export type ScopeItem={title:string;total:number|null;covered:number|null;translation:string|null};
export type ScopeSnapshot={scope:boolean;completion:boolean;names:boolean;items:ScopeItem[];total:{total:number;covered:number}|null};
export type ScopeCatalog={catalog:ScopeNode[];keys:string[];snapshot:ScopeSnapshot|null};
const count=(x:unknown):x is number=>typeof x==='number'&&Number.isSafeInteger(x)&&x>=0;
const key=(x:unknown):x is string=>typeof x==='string'&&/^(?:[a-z]+(?:-[a-z]+)*|(?:book|work):[1-9][0-9]*)$/.test(x);
const label=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0&&x.length<=400;
const pair=(x:unknown):x is {total:number;covered:number}=>!!x&&typeof x==='object'&&count((x as ScopeItem).total)&&count((x as ScopeItem).covered)&&(x as {covered:number}).covered<=(x as {total:number}).total;
export function decodeScopeSnapshot(raw:unknown):ScopeSnapshot|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const r=raw as ScopeSnapshot;
 if(typeof r.scope!=='boolean'||typeof r.completion!=='boolean'||typeof r.names!=='boolean'||r.names&&!r.scope||!Array.isArray(r.items)||r.items.length>200||(!r.scope&&r.items.length>0)||r.scope&&!r.items.length||(r.completion?!pair(r.total):r.total!==null))return null;
 for(const item of r.items){if(!item||!label(item.title)||(!r.names&&item.translation!==null)||(item.translation!==null&&!label(item.translation))||(r.completion?!pair(item):item.total!==null||item.covered!==null))return null;}
 return {scope:r.scope,completion:r.completion,names:r.names,items:r.items.map(x=>({title:x.title,total:x.total,covered:x.covered,translation:x.translation})),total:r.total===null?null:{total:r.total.total,covered:r.total.covered}};
}
export function decodeScopeCatalog(raw:unknown):ScopeCatalog|null{
 if(!raw||typeof raw!=='object'||Array.isArray(raw))return null;const r=raw as ScopeCatalog;
 if(!Array.isArray(r.catalog)||r.catalog.length>800||!Array.isArray(r.keys)||r.keys.length>200||!r.keys.every(key)||new Set(r.keys).size!==r.keys.length)return null;
 const keys=new Set<string>();
 for(const n of r.catalog){if(!n||!key(n.key)||keys.has(n.key)||!(n.parent===null||key(n.parent))||!label(n.title)||!Array.isArray(n.ids)||!n.ids.length||!n.ids.every(x=>count(x)&&x>0)||new Set(n.ids).size!==n.ids.length||!pair(n)||n.total<1||!(n.translation===null||label(n.translation)))return null;keys.add(n.key);}
 if(!r.catalog.every(n=>n.parent===null||keys.has(n.parent)))return null;
 // Catalog parent graph must be acyclic and parent must include descendant IDs.
 for(const n of r.catalog){let p=n.parent;const seen=new Set([n.key]);while(p!==null){if(seen.has(p))return null;seen.add(p);const parent=r.catalog.find(x=>x.key===p);if(!parent||n.ids.some(id=>!parent.ids.includes(id)))return null;p=parent.parent;}}
 const snapshot=r.snapshot===null?null:decodeScopeSnapshot(r.snapshot);if(r.snapshot!==null&&!snapshot)return null;
 return {catalog:r.catalog,keys:r.keys.filter(k=>keys.has(k)),snapshot};
}
export function selectScope(catalog:ScopeNode[],picked:string[],selectedKey:string):string[]{
 const node=catalog.find(x=>x.key===selectedKey);if(!node)return picked;
 if(picked.includes(selectedKey))return picked.filter(k=>k!==selectedKey);
 const selected=catalog.filter(x=>picked.includes(x.key));
 if(selected.some(x=>x.ids.some(id=>node.ids.includes(id))&&node.ids.every(id=>x.ids.includes(id))&&x.ids.length>node.ids.length))return picked;
 const next=picked.filter(k=>!catalog.find(n=>n.key===k)?.ids.some(id=>node.ids.includes(id)));
 return [...next,selectedKey];
}
export function computeScopeSnapshot(catalog:ScopeNode[],keys:string[],scope:boolean,completion:boolean,names:boolean):ScopeSnapshot|null{
 if(!scope&&!completion)return {scope:false,completion:false,names:false,items:[],total:null};
 if(names&&!scope||!keys.length||keys.length>200||new Set(keys).size!==keys.length)return null;
 const selected=catalog.filter(n=>keys.includes(n.key));if(selected.length!==keys.length)return null;
 const ids=selected.flatMap(n=>n.ids);if(new Set(ids).size!==ids.length)return null;
 return {scope,completion,names,items:scope?selected.map(n=>({title:n.title,total:completion?n.total:null,covered:completion?n.covered:null,translation:names?n.translation:null})):[],total:completion?{covered:selected.reduce((s,n)=>s+n.covered,0),total:selected.reduce((s,n)=>s+n.total,0)}:null};
}
export function scopePercent(covered:number,total:number){return total>0?Math.floor(1000*covered/total)/10:0;}

/** Keep a nonzero start visible without rounding incomplete coverage up to 100%. */
export function scopePercentLabel(covered:number,total:number){
 const percent=scopePercent(covered,total);
 return total>0&&covered>0&&percent===0?"<0.1%":percent+"%";
}
