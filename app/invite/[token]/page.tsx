import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import { ProjectLoading } from "@/app/components/project-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAcceptanceGate } from "@/lib/legal-gate";
import { PROJECT_ACCESS_LABELS, projectAccessFor } from "@/lib/project-access";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";
import { AcceptLinkForm } from "./accept-link-form";

export const metadata: Metadata = {
  title: "Project invite · DrashX",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type InvitePreview = {
  kind?: string;
  projectTitle?: string;
  role?: string;
  accessLevel?: string | null;
  accepted?: boolean;
  revoked?: boolean;
  expired?: boolean;
};

export default function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<ProjectLoading view="invite" />}>
      <Invite params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Invite({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { token } = await params;
  const query = await searchParams;
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto w-full max-w-md px-6 py-16">
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  const next = `/invite/${token}`;
  if (!supabase || !user) {
    return (
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
        <h1 className="text-2xl font-semibold">Project invite</h1>
        <p className="text-sm leading-6">
          Log in or register to review this invite. Email invites still need the invited address.
          A single-use link can be accepted once by the signed-in account that opens it.
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <Link className={accountButtonClass} href={`/login?next=${encodeURIComponent(next)}`}>
            <LogIn aria-hidden="true" className="size-4" /> Log in
          </Link>
          <Link className={accountSecondaryButtonClass} href={`/register?next=${encodeURIComponent(next)}`}>
            <UserPlus aria-hidden="true" className="size-4" /> Register
          </Link>
        </div>
      </main>
    );
  }

  const gate = await loadAcceptanceGate(supabase, user.id);
  if (gate.state === "pending") {
    redirect(`/legal/accept?next=${encodeURIComponent(next)}`);
  }

  const previewResult = await supabase.rpc("preview_project_invite", { p_token: token });
  const preview = previewResult.data as InvitePreview | null;
  if (!previewResult.error && preview?.kind === "link") {
    const accessLabel = PROJECT_ACCESS_LABELS[projectAccessFor({
      role: preview.role,
      access_level: preview.accessLevel,
    }).level];
    const blocked = preview.revoked ? "This single-use invite was revoked."
      : preview.accepted ? "This single-use invite was already used."
      : preview.expired ? "This single-use invite has expired."
      : query.inviteError === "accept" ? "This invite could not be accepted. Confirm the account email, or ask the project owner for a fresh link."
      : !user.email_confirmed_at ? "Confirm this account’s email before accepting a single-use invite."
      : null;

    return (
      <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
        <div className={pageBackTitleRowClass}>
          <PageBackLink href="/projects" label="Back to projects" />
          <h1 className="text-2xl font-semibold">Project invite</h1>
        </div>
        {blocked ? <StatusNotice tone="error">{blocked}</StatusNotice> : (
          <AcceptLinkForm
            token={token}
            projectTitle={preview.projectTitle || "this project"}
            accessLabel={accessLabel}
          />
        )}
      </main>
    );
  }

  const { data: projectId, error } = await supabase.rpc("accept_project_invite", {
    p_token: token,
  });
  if (error?.message?.includes("legal acceptance required")) {
    redirect(`/legal/accept?next=${encodeURIComponent(next)}`);
  }
  if (!error && projectId) {
    const { data: project } = await supabase
      .from("projects")
      .select("slug")
      .eq("id", projectId)
      .maybeSingle();
    redirect(project?.slug ? `/projects/${project.slug}` : "/projects");
  }

  await supabase.rpc("accept_my_invites");
  return (
    <main className="mx-auto flex w-full max-w-md flex-col gap-4 px-6 py-16">
      <div className={pageBackTitleRowClass}>
        <PageBackLink href="/projects" label="Back to projects" />
        <h1 className="text-2xl font-semibold">Invite</h1>
      </div>
      <StatusNotice tone="error">This invite could not be accepted. Check that you’re signed in with the invited email, or ask the project owner for a fresh link.</StatusNotice>
    </main>
  );
}
