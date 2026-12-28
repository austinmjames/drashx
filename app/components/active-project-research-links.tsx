"use client";

import { useEffect, useState } from "react";
import { activeProjectResearchAvailability } from "./project-research-availability";
import { ProjectResearchList } from "./project-research-list";
import { type ContextProps, useWorkspaceProject } from "./workspace-project-context";

/** Same client-side selection as the header, including Router Cache restores and project switches
 * from non-reader pages. Never render an older project's link while the new capability is loading. */
export function ActiveProjectResearchLinksClient(props: ContextProps) {
  const { selected, ready } = useWorkspaceProject(props);
  const slug = ready ? selected?.slug : undefined;
  const [result, setResult] = useState<Awaited<ReturnType<typeof activeProjectResearchAvailability>>>(null);
  useEffect(() => {
    if (!slug) return;
    let active = true;
    void activeProjectResearchAvailability(slug).then(value => { if (active) setResult(value); }).catch(() => { if (active) setResult(null); });
    return () => { active = false; };
  }, [slug]);
  if (!selected || !slug || result?.slug !== slug) return null;
  return <ProjectResearchList slug={slug} title={selected.title} maps={result.maps} timelines={result.timelines} />;
}
