/** AUS-278, deliberately separate from automatic analytics and UI feedback toasts. */
export const feedbackSurfaces = ["reader", "writing", "export", "research", "account", "other"] as const;
export type FeedbackSurface = typeof feedbackSurfaces[number];
export const feedbackStatuses = ["pending", "approved", "hidden"] as const;
export type FeedbackStatus = typeof feedbackStatuses[number];
const member = <T extends string>(values: readonly T[], v: unknown): v is T =>
  typeof v === "string" && (values as readonly string[]).includes(v);
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? v as Record<string, unknown> : null;
const count = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0;
const stars = (v: unknown): v is number => count(v) && v >= 1 && v <= 5;
const bounded = (v: unknown, max: number): v is string => typeof v === "string" && Array.from(v).length <= max;
const name = (v: unknown): v is string =>
  bounded(v, 99) && !!v.trim() && !/[@<>\p{Cc}]|https?:\/\/|www\./iu.test(v);
const uuid = (v: unknown): v is string =>
  typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);

export type FeedbackSave = {
  p_revision: number; p_request: string; p_rating: number; p_comment: string | null;
  p_public: boolean; p_name: string | null; p_surface: FeedbackSurface;
};
/** Reject unknown fields so a caller cannot accidentally forward a route or account ID. */
export function validateFeedbackSave(value: unknown): FeedbackSave | null {
  const v = obj(value);
  if (!v || Object.keys(v).sort().join(",") !==
    ["p_revision","p_request","p_rating","p_comment","p_public","p_name","p_surface"].sort().join(",") ||
    !count(v.p_revision) || v.p_revision >= Number.MAX_SAFE_INTEGER || !uuid(v.p_request) ||
    !stars(v.p_rating) || typeof v.p_public !== "boolean" || (v.p_comment !== null && !bounded(v.p_comment,1000)) ||
    (v.p_public ? !name(v.p_name) : v.p_name !== null) || !member(feedbackSurfaces,v.p_surface)) return null;
  return {
    p_revision:v.p_revision,p_request:v.p_request,p_rating:v.p_rating,p_comment:v.p_comment as string | null,
    p_public:v.p_public,p_name:v.p_name as string | null,p_surface:v.p_surface
  };
}
export type FeedbackOwner = {
  canSubmit:boolean;revision:number;rating:number|null;comment:string|null;publicOptIn:boolean;
  displayName:string|null;surface:FeedbackSurface|null;moderationStatus:FeedbackStatus|null;
};
export function decodeFeedbackOwner(value:unknown): FeedbackOwner|null {
  const v=obj(value);
  if (!v || typeof v.canSubmit!=="boolean" || !count(v.revision) ||
   (v.rating!==null && !stars(v.rating)) || (v.comment!==null && !bounded(v.comment,1000)) ||
   typeof v.publicOptIn!=="boolean" || (v.publicOptIn ? !name(v.displayName) : v.displayName!==null) ||
   (v.rating===null ? v.comment!==null || v.surface!==null || v.moderationStatus!==null || v.publicOptIn
                  : v.revision===0 || !member(feedbackSurfaces,v.surface) || !member(feedbackStatuses,v.moderationStatus))) return null;
  return {canSubmit:v.canSubmit,revision:v.revision,rating:v.rating as number|null,comment:v.comment as string|null,
    publicOptIn:v.publicOptIn,displayName:v.displayName as string|null,surface:v.surface as FeedbackSurface|null,
    moderationStatus:v.moderationStatus as FeedbackStatus|null};
}
export type PublicFeedbackReview = {rating:number;comment:string|null;displayName:string;featured:boolean};
export type PublicFeedbackPage = {visible:false;reviews:[]} |
 {visible:true;count:number;average:number;schemaCandidate:boolean;reviews:PublicFeedbackReview[];hasMore:boolean};
/** Fail closed: threshold and aggregate always come from the same public DB snapshot. */
export function decodePublicFeedback(value:unknown): PublicFeedbackPage|null {
  const v=obj(value);
  if (!v || !Array.isArray(v.reviews)) return null;
  if (v.visible===false && v.reviews.length===0 && Object.keys(v).length===2) return {visible:false,reviews:[]};
  if (v.visible!==true || !count(v.count) || v.count<5 || typeof v.average!=="number" ||
    !Number.isFinite(v.average) || v.average<1 || v.average>5 || v.schemaCandidate!==(v.count>=10) ||
    typeof v.hasMore!=="boolean" || v.reviews.length>50 || v.reviews.length>v.count) return null;
  const reviews:PublicFeedbackReview[]=[];
  for (const item of v.reviews) {
    const r=obj(item);
    if (!r || !stars(r.rating) || !name(r.displayName) || (r.comment!==null&&!bounded(r.comment,1000)) ||
      typeof r.featured!=="boolean" || Object.keys(r).length!==4) return null;
    reviews.push({rating:r.rating,comment:r.comment as string|null,displayName:r.displayName,featured:r.featured});
  }
  if (reviews.filter(r=>r.featured).length>4) return null;
  return {visible:true,count:v.count,average:v.average,schemaCandidate:v.schemaCandidate,reviews,hasMore:v.hasMore};
}

/** Local-only prompt preference. Do not transmit or record value moments. */
export const FEEDBACK_PROMPT_COOLDOWN_MS=45*24*60*60*1000;
export type FeedbackPromptPreference={lastShownAt:number|null;neverAsk:boolean};
export function mayPromptForFeedback(preference:FeedbackPromptPreference, now:number,
  context:{eligible:boolean;completedValueMoment:boolean;editing:boolean}):boolean {
  return context.eligible && context.completedValueMoment && !context.editing && !preference.neverAsk &&
    Number.isFinite(now) && now>=0 &&
    (preference.lastShownAt===null || (Number.isFinite(preference.lastShownAt) &&
      preference.lastShownAt>=0 && now-preference.lastShownAt>=FEEDBACK_PROMPT_COOLDOWN_MS));
}
