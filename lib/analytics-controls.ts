import "server-only";
import { cache } from "react";
import { analyticsSettings } from "./analytics-config";

/** Share only the existing verified availability result, never credentials. */
const keep=10*60_000;
let confirmedAt=0;
// One failed read must not make the question and the setting come and go. This only decides
// whether to show them: the metrics endpoint checks the policy itself before every report.
export const verifiedAnalyticsControls=cache(async()=>{
 const settings=analyticsSettings();
 if(!settings)return false;
 if(await settings.policyIsCurrent()||await settings.policyIsCurrent()){confirmedAt=Date.now();return true;}
 return Date.now()-confirmedAt<keep;
});
