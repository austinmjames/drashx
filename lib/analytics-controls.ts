import "server-only";
import { cache } from "react";
import { analyticsSettings } from "./analytics-config";

/** Share only the existing verified availability result, never credentials. */
export const verifiedAnalyticsControls=cache(async()=>{
 const settings=analyticsSettings();return settings ? await settings.policyIsCurrent():false;
});
