import Link from "next/link";
import { BookOpenText, FilePenLine, Languages } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import type { Audience } from "@/lib/audience-pages";
import { currentProjectResume } from "@/lib/project-resume";
import { currentUser } from "@/lib/supabase/server";

const shape = `${actionButtonClass("primary")} min-h-12`;
/** One primary action. Authors with a project they can edit go back to it; guests register first. */
export async function AudienceAction({ audience }: { audience: Audience }) {
  if (audience === "readers") return <Link href="/browse" className={shape}><BookOpenText aria-hidden="true" className="size-4" />Browse texts</Link>;
  const [{ user }, resume] = await Promise.all([currentUser(), currentProjectResume()]);
  const fresh = user ? "/projects/new" : "/register?next=%2Fprojects%2Fnew";
  return audience === "authors"
    ? <Link href={resume && resume.project.role !== "viewer" ? resume.href : fresh} prefetch={false} className={shape}><FilePenLine aria-hidden="true" className="size-4" />Start writing</Link>
    : <Link href={fresh} prefetch={false} className={shape}><Languages aria-hidden="true" className="size-4" />Start a translation project</Link>;
}
