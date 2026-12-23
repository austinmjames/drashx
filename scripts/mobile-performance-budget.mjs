// Lab checks only: the event sample is not production field INP.
export const mobilePerformanceBudget = Object.freeze({lcpMs:2500,cls:0.1,interactionMs:200});
export function localPerformanceOrigin(value) {
  const url = new URL(value);
  if (!["http:","https:"].includes(url.protocol) || !["localhost","127.0.0.1","[::1]"].includes(url.hostname)
    || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("Performance audit requires a localhost origin.");
  }
  return url.origin;
}
export function mobileBudgetFailures(sample) {
  const result=[];
  for (const [key, threshold] of Object.entries(mobilePerformanceBudget)) {
    const value=sample[key];
    if(!Number.isFinite(value) || value<0 || (key==="lcpMs"&&value===0)) result.push(key+": unavailable");
    else if(value>=threshold) result.push(key+": "+value+" exceeds strict < "+threshold);
  }
  if(sample.overflow!==false) result.push("Horizontal overflow or unknown viewport");
  return result;
}
