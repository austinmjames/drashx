import Link from "next/link";
import { SquarePen } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import type { Guide } from "@/lib/guides";
import { projectCreationHref } from "@/lib/project-passage";
import { currentUser } from "@/lib/supabase/server";

/** Opens a new project at the guide's first passage. Guests register first and keep the passage. */
export async function GuideAction({ start }: { start: NonNullable<Guide["start"]> }) {
  const { user } = await currentUser(), create = projectCreationHref(start);
  return <Link href={user ? create : `/register?next=${encodeURIComponent(create)}`} prefetch={false} className={`${actionButtonClass("primary")} min-h-12`}><SquarePen aria-hidden="true" className="size-4" />{start.label}</Link>;
}
