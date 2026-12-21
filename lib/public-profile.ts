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

export type ProfileDraft = {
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
  organization_name: string;
  organization_url: string;
  bookstore_url: string;
  project_titles: string[];
  show_projects: boolean;
  image_data: string | null;
};

export const emptyDraft: ProfileDraft = {
  public_name:"",handle:null,bio:"",status:"",religion:"",show_religion:false,denomination:"",show_denomination:false,interests:[],primary_language:"",published:false,publication_consent_at:null,
  author_url:"",organization_name:"",organization_url:"",bookstore_url:"",project_titles:[],show_projects:false,image_data:null,
};

/** Accept an empty value or an HTTP/HTTPS URL with no credentials. */
export function profileWebUrl(input:string): string | null {
  if(!input)return "";
  if(input.length>300)return null;
  try{
    const url=new URL(input);
    return (url.protocol==="https:" || url.protocol==="http:") && !url.username && !url.password && url.href.length<=300 ? url.href : null;
  }catch{return null;}
}

/** @deprecated Use profileWebUrl. Kept for existing profile URL checks. */
export const httpsProfileUrl = profileWebUrl;

/** Link to the real public page only after the saved profile has consent. */
export function publicProfileHref(draft: Pick<ProfileDraft, "published" | "publication_consent_at" | "handle">): string | null {
  const { published, publication_consent_at, handle } = draft;
  return published && publication_consent_at && handle && /^[a-z][a-z0-9-]{2,29}$/.test(handle)
    ? `/people/${encodeURIComponent(handle)}` : null;
}

/** Only explicitly chosen public fields belong to a published response. */
export function profilePreview(d:ProfileDraft) {
  return {
    name:d.public_name,handle:d.handle,bio:d.bio,status:d.status,image:d.image_data,
    religion:d.show_religion ? d.religion : "",denomination:d.show_denomination?d.denomination:"",interests:d.interests,primaryLanguage:d.primary_language,projects:d.show_projects ? d.project_titles : [],
    authorUrl:d.author_url,organization:d.organization_name,organizationUrl:d.organization_url,bookstoreUrl:d.bookstore_url??"",
  };
}


export type PublishedProfile = Pick<ProfileDraft, "public_name"|"handle"|"bio"|"status"|"image_data"|"author_url"|"organization_name"|"organization_url"|"bookstore_url"|"religion"|"denomination"|"project_titles"|"interests"|"primary_language">;
export function publishedPreview(page:PublishedProfile) {
  return profilePreview({...emptyDraft,...page,bookstore_url:typeof page.bookstore_url==="string"?page.bookstore_url:"",show_religion:true,show_denomination:true,show_projects:true});
}


export function isPublishedProfile(value:unknown): value is PublishedProfile {
  if (!value || typeof value !== "object") return false;
  const p=value as Record<string,unknown>;
  const text=["public_name","handle","bio","status","author_url","organization_name","organization_url","religion","denomination","primary_language"];
  return text.every(key=>typeof p[key]==="string") &&
    (p.bookstore_url===undefined||typeof p.bookstore_url==="string") &&
    (p.image_data===null||typeof p.image_data==="string") &&
    Array.isArray(p.project_titles)&&p.project_titles.every(v=>typeof v==="string") &&
    Array.isArray(p.interests)&&p.interests.every(v=>typeof v==="string");
}
