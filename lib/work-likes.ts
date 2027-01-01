/** #271: one private like per reader. `count` is null unless the author shows it, or is looking at their own work. */
export type WorkLikeState={liked:boolean;mine:boolean;canLike:boolean;count:number|null;limited:boolean};
export type WorkLikePreferences={works:boolean;profile:boolean};
const record=(v:unknown)=>v&&typeof v==="object"&&!Array.isArray(v)?v as Record<string,unknown>:null;
export const decodeLikeCount=(v:unknown)=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0?v:null;
export function decodeWorkLikeState(v:unknown):WorkLikeState|null{
 const r=record(v);if(!r||typeof r.liked!=="boolean"||typeof r.mine!=="boolean"||typeof r.can_like!=="boolean")return null;
 return {liked:r.liked,mine:r.mine,canLike:r.can_like,count:decodeLikeCount(r.count),limited:r.limited===true};
}
export function decodeWorkLikePreferences(v:unknown):WorkLikePreferences|null{
 const r=record(v);return r&&typeof r.works==="boolean"&&typeof r.profile==="boolean"?{works:r.works,profile:r.profile}:null;
}
export const likeCountLabel=(count:number)=>count.toLocaleString("en-US")+(count===1?" like":" likes");
