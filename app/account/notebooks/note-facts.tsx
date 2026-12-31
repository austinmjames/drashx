/** What a note says about itself, on one line. */
export function Facts({facts}:{facts:string[]}){
 const shown=facts.filter(Boolean);
 return shown.length>0&&<span className="text-xs text-fg-secondary">{shown.map((fact,index)=><span key={index}>{index>0&&" · "}<bdi className="wrap-anywhere">{fact}</bdi></span>)}</span>;
}
