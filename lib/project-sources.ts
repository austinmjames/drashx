import type { ProjectSources } from "@/app/components/citation-insert";
import { loadSources } from "@/app/projects/[slug]/tools/actions";

/** What an editor needs to cite this project's sources (#156). Call it only when project tools are available. */
export const projectSources = (project: number, slug: string): ProjectSources =>
  ({ load: loadSources.bind(null, project), href: `/projects/${encodeURIComponent(slug)}/tools/sources` });
