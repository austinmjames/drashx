import {Star} from "lucide-react";

const stars=[1,2,3,4,5];
const face=(on:boolean)=>`size-6 ${on?"fill-current text-fg-primary":"text-fg-secondary"}`;
/** "4 out of 5 stars", drawn. */
export function Stars({rating,small=false}:{rating:number;small?:boolean}){
 return <span role="img" aria-label={`${rating} out of 5 stars`} className="inline-flex">{stars.map(star=><Star key={star} aria-hidden="true" strokeWidth={1.5} className={small?face(star<=rating).replace("size-6","size-4"):face(star<=rating)}/>)}</span>;
}
/** One to five, as radio buttons, so the arrow keys and a screen reader work as usual. */
export function StarRating({value,onChange,disabled}:{value:number|null;onChange:(rating:number)=>void;disabled:boolean}){
 return <fieldset disabled={disabled} className="min-w-0"><legend className="text-sm font-medium">Rating</legend>
  <div className="-ms-2.5 flex">{stars.map(star=><label key={star} className="relative grid size-11 cursor-pointer place-items-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-focus-ring">
   <input type="radio" name="rating" required value={star} checked={value===star} onChange={()=>onChange(star)} aria-label={star===1?"1 star":`${star} stars`} className="absolute inset-0 size-full cursor-pointer opacity-0"/>
   <Star aria-hidden="true" strokeWidth={1.5} className={face(value!==null&&star<=value)}/>
  </label>)}</div>
 </fieldset>;
}
