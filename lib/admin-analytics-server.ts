import "server-only";
import { productionAnalyticsEnvironment } from "./analytics-production-environment.mjs";
import { type FeatureAnalytics } from "./admin-analytics-report";
import { fetchGoogleFeatureReport } from "./admin-analytics-client";
import { readAdminAccess } from "./site-admin-server";

/** Separate, explicitly configured read credential. Never use measurement
 * protocol secrets, viewer cookies, or a client-exposed token. Only the admin
 * page calls this, and provider requests cannot run in staging/Preview. */
export async function readFeatureAnalytics(from:string,to:string):Promise<FeatureAnalytics>{
 if(!productionAnalyticsEnvironment(process.env))return {status:"unconfigured"};
 const property=process.env.DRASHX_GA_REPORT_PROPERTY_ID,raw=process.env.DRASHX_GA_REPORT_SERVICE_ACCOUNT_JSON;
 if(!property||!raw)return {status:"unconfigured"};
 if(!await readAdminAccess())return {status:"unavailable"};
 return fetchGoogleFeatureReport(property,raw,from,to);
}
