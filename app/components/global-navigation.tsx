import { currentUser } from "@/lib/supabase/server";
import { currentReaderProjects } from "@/lib/reader-projects";
import { publicProfileHref } from "@/lib/public-profile";
import { GlobalNavigationClient } from "./global-navigation-client";

export async function GlobalNavigation() {
  const [{supabase,user},projects]=await Promise.all([currentUser(),currentReaderProjects()]);
  const own= supabase&&user ? await supabase.from("public_profile_drafts").select("handle,published,publication_consent_at").eq("user_id",user.id).maybeSingle():null;
  const ownerPublicHref=own&&!own.error&&own.data?publicProfileHref(own.data):null;
  return <GlobalNavigationClient account={{signedIn:Boolean(user),ownerPublicHref}}
    projectSlugs={projects.map(project=>project.slug)}/>;
}
