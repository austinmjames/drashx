/** Each option controls only a single publicly projected field. The legacy
 * schema has no section switches, so it remains a separate fallback mode. */
export const profileSectionVisibilityFields = [
  ["show_bio_public","Bio"],
  ["show_status_public","Status update"],
  ["show_primary_language_public","Primary language"],
  ["show_interests_public","Areas of interest"],
  ["show_author_website_public","Author website"],
  ["show_organization_name_public","Organization name"],
  ["show_organization_website_public","Organization website"],
  ["show_photo_public","Saved profile photo"],
  ["show_followers_public","Follower count"],
  ["show_following_public","Following count"],
] as const;
export type ProfileSectionVisibilityField=typeof profileSectionVisibilityFields[number][0];
export type ProfileSectionVisibility=Record<ProfileSectionVisibilityField,boolean>;
export const profileSectionVisibilityColumns=profileSectionVisibilityFields.map(([key])=>key).join(",");
export function emptyProfileSectionVisibility():ProfileSectionVisibility{
  return Object.fromEntries(profileSectionVisibilityFields.map(([key])=>[key,false])) as ProfileSectionVisibility;
}
export function readProfileSectionVisibility(value:unknown):ProfileSectionVisibility|null{
  if(!value||typeof value!=="object"||Array.isArray(value))return null;
  const record=value as Record<string,unknown>;
  if(!profileSectionVisibilityFields.every(([key])=>typeof record[key]==="boolean"))return null;
  return Object.fromEntries(profileSectionVisibilityFields.map(([key])=>[key,record[key]])) as ProfileSectionVisibility;
}
export function sectionVisibilityFromForm(form:FormData):ProfileSectionVisibility{
  return Object.fromEntries(profileSectionVisibilityFields.map(([key])=>[key,form.has(key)])) as ProfileSectionVisibility;
}
export function decodePublicRelationshipCount(value:unknown):number|null{
  return typeof value==="number"&&Number.isSafeInteger(value)&&value>=0?value:null;
}
