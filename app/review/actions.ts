"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { managerContext, managerDiscussionHref } from "@/app/projects/[slug]/articles/manager-data";
import { notificationKey, notificationsHref, parseNotificationQuery } from "@/lib/notifications";
import { reviewTargetHref, validReviewId } from "@/lib/personal-review";
import { communityEventTarget } from "@/lib/project-announcement-discussion";
import { currentUser } from "@/lib/supabase/server";

/** Marks one notification read and goes to the exact reply or update. */
export async function openNotification(form: FormData) {
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=%2Freview");
  const back = parseNotificationQuery(Object.fromEntries(form)), key = notificationKey(form.get("key"));
  const unavailable = () => redirect(notificationsHref(back, { notice: true }));
  if (!key) return unavailable();
  const { data, error } = await supabase.rpc("open_my_notification", { p_key: key });
  if (error || !data || typeof data !== "object") return unavailable();
  revalidatePath("/review");
  const row = data as Record<string, unknown>, reply = validReviewId(row.reply_id), returnTo = notificationsHref(back, { key });
  if (row.kind === "status" && key.startsWith("status:")) {
    return typeof row.handle === "string" && /^[a-z0-9][a-z0-9_-]{0,79}$/i.test(row.handle) ? redirect(`/people/${encodeURIComponent(row.handle)}`) : unavailable();
  }
  if (row.kind === "update" || row.kind === "comment") return redirect(communityEventTarget(data) ?? notificationsHref(back, { notice: true }));
  if (row.kind === "commentary") return redirect(reviewTargetHref(row as Parameters<typeof reviewTargetHref>[0], returnTo) ?? notificationsHref(back, { notice: true }));
  const article = validReviewId(row.article_id);
  if (row.kind !== "article" || !article || !reply || typeof row.project_slug !== "string") return unavailable();
  const path = await managerDiscussionHref(await managerContext(row.project_slug), row.project_slug, article);
  if (!path) return unavailable();
  const url = new URL(path, "https://drashx.com");
  url.searchParams.set("note", String(reply)); url.searchParams.set("reviewReturn", returnTo); url.hash = `article-note-${reply}`;
  redirect(url.pathname + url.search + url.hash);
}
