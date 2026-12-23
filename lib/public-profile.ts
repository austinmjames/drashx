import {decodePublicRelationshipCount,emptyProfileSectionVisibility,profileSectionVisibilityFields,readProfileSectionVisibility,type ProfileSectionVisibility} from "./profile-section-visibility";
import {bookstoreLink} from "./profile-bookstore-link";
import {parseAvatarSelection,type AvatarSelection} from "./avatar-selection";
export const profileInterests = [
  ["history","History"], ["culture","Culture"],
  ["peshat","Peshat (plain meaning)"], ["drash","Drash (interpretation)"],
  ["remez","Remez (allusion)"], ["sod","Sod (mystical interpretation)"],
  ["interfaith","Interfaith discussion"], ["languages","Biblical languages"],
  ["textual-criticism","Textual criticism"], ["archaeology","Archaeology"],
  ["ancient-near-east","Ancient Near East"], ["second-temple","Second Temple Judaism"],
  ["rabbinic-literature","Rabbinic literature"], ["literary-analysis","Literary analysis"],
  ["theology","Theology"], ["ethics","Ethics"], ["liturgy-practice","Liturgy and practice"],
  ["translation","Translation studies"],
] as const;
export const interestKeys = new Set<string>(profileInterests.map(([key])=>key));
export const interestLabels: Record<string,string> = Object.fromEntries(profileInterests);

export type ProfileDraft = Partial<ProfileSectionVisibility> & {
  public_name: string;
  handle: string | null;
  bio: string;
  status: string;
  religion: string;
  show_religion: boolean;
  denomination: string;
  show_denomination: boolean;
  interests: string[];
  primary_language: string;
  published: boolean;
  search_discoverable?: boolean;
  publication_consent_at: string | null;
  author_url: string;
  bookstore_url?:string;
  show_bookstore_public?:boolean;
  organization_name: string;
  organization_url: string;
  project_titles: string[];
  show_projects: boolean;
  image_data: string | null;
  avatar_style?:AvatarSelection|null;
  show_avatar_public?:boolean;
  show_avatar_project?:boolean;
  show_bio_project?:boolean;
  followers_count?:number|null;
  following_count?:number|null;
};

export const emptyDraft: ProfileDraft = {
  public_name:"",handle:null,bio:"",status:"",religion:"",show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:false,publication_consent_at:null,
  author_url:"",organization_name:"",organization_url:"",project_titles:[],show_projects:false,image_data:null,
};

export function httpsProfileUrl(input:string): string | null {
  if(!input)return "";
  if(input.length>300)return null;
  try{
    const url=new URL(input);
    return url.protocol==="https:" && !url.username && !url.password && url.href.length<=300 ? url.href : null;
  }catch{return null;}
}

/** Link to the real public page only after the saved profile has consent. */
export function publicProfileHref(draft: Pick<ProfileDraft, "published" | "publication_consent_at" | "handle">): string | null {
  const { published, publication_consent_at, handle } = draft;
  return published && publication_consent_at && handle && /^[a-z][a-z0-9-]{2,29}$/.test(handle)
    ? `/people/${encodeURIComponent(handle)}` : null;
}

/** Only explicitly chosen public fields belong to a published response. */
export function profilePreview(d:ProfileDraft) {
  const style=parseAvatarSelection(d.avatar_style);
  // Legacy rows lack the new switches. An independently present false Bio
  // choice remains effective even before the full section schema is present.
  const full=readProfileSectionVisibility(d);
  const partial=profileSectionVisibilityFields.some(([key])=>key!=="show_bio_public"&&Object.hasOwn(d,key))&&!full;
  const allowed=(key:keyof ProfileSectionVisibility)=>!partial&&d[key]!==false;
  const photoVisible=!style&&allowed("show_photo_public");
  return {
    name:d.public_name,handle:d.handle,bio:allowed("show_bio_public")?d.bio:"",status:allowed("show_status_public")?d.status:"",
    image:photoVisible?d.image_data:null,photoVisible,
    ...(d.show_avatar_public&&style?{avatar:style}:{}),
    religion:d.show_religion?d.religion:"",denomination:d.show_denomination?d.denomination:"",
    interests:allowed("show_interests_public")?d.interests:[],primaryLanguage:allowed("show_primary_language_public")?d.primary_language:"",
    projects:d.show_projects?d.project_titles:[],
    authorUrl:allowed("show_author_website_public")?d.author_url:"",organization:allowed("show_organization_name_public")?d.organization_name:"",
    bookstoreUrl:d.show_bookstore_public===true?bookstoreLink(d.bookstore_url??"")??"":"",
    organizationUrl:allowed("show_organization_website_public")?d.organization_url:"",
    followers:!partial&&d.show_followers_public===true?decodePublicRelationshipCount(d.followers_count):null,
    following:!partial&&d.show_following_public===true?decodePublicRelationshipCount(d.following_count):null,
  };
}


export type PublishedProfile = Pick<ProfileDraft, "public_name"|"handle"|"bio"|"status"|"image_data"|"author_url"|"bookstore_url"|"organization_name"|"organization_url"|"religion"|"denomination"|"project_titles"|"interests"|"primary_language"|"avatar_style"|"followers_count"|"following_count">;
export function publishedPreview(page:PublishedProfile) {
  return profilePreview({...emptyDraft,...Object.fromEntries(Object.keys(emptyProfileSectionVisibility()).map(key=>[key,true])),...page,show_bookstore_public:!!page.bookstore_url,show_avatar_public:!!page.avatar_style,show_religion:true,show_denomination:true,show_projects:true,show_followers_public:decodePublicRelationshipCount(page.followers_count)!==null,show_following_public:decodePublicRelationshipCount(page.following_count)!==null});
}


export function isPublishedProfile(value:unknown): value is PublishedProfile {
  if (!value || typeof value !== "object") return false;
  const p=value as Record<string,unknown>;
  const text=["public_name","handle","bio","status","author_url","organization_name","organization_url","religion","denomination","primary_language"];
  return text.every(key=>typeof p[key]==="string") &&
    (p.bookstore_url===undefined||typeof p.bookstore_url==="string") &&
    (p.image_data===null||typeof p.image_data==="string") &&
    (p.followers_count===undefined||p.followers_count===null||decodePublicRelationshipCount(p.followers_count)!==null) &&
    (p.following_count===undefined||p.following_count===null||decodePublicRelationshipCount(p.following_count)!==null) &&
    Array.isArray(p.project_titles)&&p.project_titles.every(v=>typeof v==="string") &&
    Array.isArray(p.interests)&&p.interests.every(v=>typeof v==="string");
}
