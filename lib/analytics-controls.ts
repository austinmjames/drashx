import "server-only";
import { cache } from "react";
import { analyticsSettings } from "./analytics-config";

const keep=10*60_000;
let confirmedAt=0;
/** `verified`: the published policy was confirmed for this page. Google's tag and the question need it.
 * `shown`: the preference button, which stays through a short failed read instead of coming and going. */
export const analyticsControls=cache(async()=>{
 const settings=analyticsSettings();
 if(!settings)return {shown:false,verified:false};
 if(await settings.policyIsCurrent()){confirmedAt=Date.now();return {shown:true,verified:true};}
 return {shown:Date.now()-confirmedAt<keep,verified:false};
});
