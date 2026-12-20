import { loadAccountShell } from "@/lib/account-shell";
import { currentReaderProjects } from "@/lib/reader-projects";
import { GlobalNavigationClient } from "./global-navigation-client";

export async function GlobalNavigation() {
  const [account,projects]=await Promise.all([loadAccountShell(),currentReaderProjects()]);
  return <GlobalNavigationClient account={{signedIn:account.signedIn,fullName:account.fullName,email:account.email}}
    projectSlugs={projects.map(project=>project.slug)}/>;
}
