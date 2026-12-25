import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { readAdminAccess } from "@/lib/site-admin-server";

/** Settings row for site administrators. Renders nothing for anyone else. */
export async function AdminLink() {
  const access = await readAdminAccess();
  if (!access) return null;
  return <div className="mt-5 border-t border-border-subtle pt-4"><Link prefetch={false} href="/admin" className="inline-flex min-h-11 items-center gap-2 rounded-lg text-base font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-focus-ring">
    Admin{" "}{access.openReports > 0 && <span className="text-sm font-normal text-fg-secondary">{access.openReports} open {access.openReports === 1 ? "report" : "reports"}</span>}<ChevronRight className="size-4 text-fg-secondary rtl:rotate-180" aria-hidden="true" /></Link></div>;
}
