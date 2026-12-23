import {sectionVisibilityFromForm} from "./profile-section-visibility";
import {parseAvatarSelection} from "./avatar-selection";
import {defaultAvatar} from "./avatar-options";
import { profileTradition } from "./profile-options";
import { interestKeys, profilePreview, type ProfileDraft } from "./public-profile";

export type PreviewProject = {id:number;title:string};
/** Client-only projection of the editor's current form. Mirrors the same
 * consent/visibility fields as the saved public profile; never persists them. */
export function liveProfileDraft(form:FormData,saved:ProfileDraft,projects:readonly PreviewProject[]):ProfileDraft {
  const text=(name:string)=>String(form.get(name)??"").trim();
  const tradition=profileTradition(text("religion_option"),text("religion_other"),text("denomination_option"),text("denomination_other"));
  const selected=new Set(form.getAll("project").map(Number));
  let avatar=saved.avatar_style;if(form.has("avatar_preview_present")){try{avatar=parseAvatarSelection(JSON.parse(text("avatar_preview_style")));}catch{avatar=null;}}else if(form.has("avatar_present")){try{avatar=parseAvatarSelection(JSON.parse(text("avatar_style")));}catch{avatar=null;}}
  return {
    ...saved,
    ...(form.has("profile_section_visibility_present")?sectionVisibilityFromForm(form):{}),
    ...(form.has("public_bio_present")?{show_bio_public:form.has("show_bio_public")}:{}),
    ...(form.has("project_bio_present")?{show_bio_project:form.has("show_bio_project")}:{}),
    ...(form.has("avatar_preview_present")?{avatar_style:avatar??defaultAvatar,show_avatar_public:true,show_avatar_project:true,show_photo_public:false}:form.has("avatar_present")?{avatar_style:avatar,show_avatar_public:!!avatar&&form.has("show_avatar_public"),show_avatar_project:!!avatar&&form.has("show_avatar_project")}:{}),public_name:text("public_name"),handle:text("handle").toLowerCase()||null,bio:text("bio"),status:text("status"),
    primary_language:text("primary_language"),religion:tradition?.religion??"",denomination:tradition?.denomination??"",
    show_religion:form.has("show_religion"),show_denomination:form.has("show_denomination"),
    interests:[...new Set(form.getAll("interest").map(String))].filter(key=>interestKeys.has(key)),
    project_titles:projects.filter(p=>selected.has(p.id)).map(p=>p.title).slice(0,6),show_projects:form.has("show_projects"),
    ...(form.has("bookstore_visibility_present")?{bookstore_url:text("bookstore_url"),show_bookstore_public:form.has("show_bookstore_public")}:{}),
    author_url:text("author_url"),organization_name:text("organization_name"),organization_url:text("organization_url"),
    published:form.has("published"),search_discoverable:form.has("published")&&form.has("search_discoverable"),
    image_data:form.has("remove_image")?null:saved.image_data,
  };
}
export const liveProfilePreview=(form:FormData,saved:ProfileDraft,projects:readonly PreviewProject[])=>profilePreview(liveProfileDraft(form,saved,projects));
