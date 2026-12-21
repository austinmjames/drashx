import { profileTradition } from "./profile-options";
import { interestKeys, profilePreview, type ProfileDraft } from "./public-profile";

export type PreviewProject = {id:number;title:string};
/** Client-only projection of the editor's current form. Mirrors the same
 * consent/visibility fields as the saved public profile; never persists them. */
export function liveProfileDraft(form:FormData,saved:ProfileDraft,projects:readonly PreviewProject[]):ProfileDraft {
  const text=(name:string)=>String(form.get(name)??"").trim();
  const tradition=profileTradition(text("religion_option"),text("religion_other"),text("denomination_option"),text("denomination_other"));
  const selected=new Set(form.getAll("project").map(Number));
  return {
    ...saved,public_name:text("public_name"),handle:text("handle").toLowerCase()||null,bio:text("bio"),status:text("status"),
    primary_language:text("primary_language"),religion:tradition?.religion??"",denomination:tradition?.denomination??"",
    show_religion:form.has("show_religion"),show_denomination:form.has("show_denomination"),
    interests:[...new Set(form.getAll("interest").map(String))].filter(key=>interestKeys.has(key)),
    project_titles:projects.filter(p=>selected.has(p.id)).map(p=>p.title).slice(0,6),show_projects:form.has("show_projects"),
    author_url:text("author_url"),organization_name:text("organization_name"),organization_url:text("organization_url"),bookstore_url:text("bookstore_url"),
    published:form.has("published"),search_discoverable:form.has("published")&&form.has("search_discoverable"),
    image_data:form.has("remove_image")?null:saved.image_data,
  };
}
export const liveProfilePreview=(form:FormData,saved:ProfileDraft,projects:readonly PreviewProject[])=>profilePreview(liveProfileDraft(form,saved,projects));
