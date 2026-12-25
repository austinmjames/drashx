import Link from "next/link";
import { Copy } from "lucide-react";
import { actionButtonClass } from "@/app/components/action-button";
import { currentUser } from "@/lib/supabase/server";
import { decodeImportSources, WORK_KINDS } from "@/lib/work-import";

/** Shown only when import is on and there is something of yours to copy. */
export async function ImportMyWorkLink() {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) return null;
  const { data, error } = await supabase.rpc("my_import_sources");
  const sources = error ? null : decodeImportSources(data);
  if (!sources?.some(source => WORK_KINDS.some(kind => source[kind] > 0))) return null;
  return <Link prefetch={false} href="/projects/import" className={actionButtonClass("quiet")}><Copy className="size-4" aria-hidden="true" />Import my work</Link>;
}
