import { loadInviteCreditOptions } from "@/lib/publication-credit-data";
import { PageBackLink, pageBackTitleRowClass } from "@/app/components/page-back-link";
import type { Metadata } from "next";
import { ProjectInvitationResponse } from "@/app/components/project-invitation-response";
import { decodeInvitationLinkState, formatInvitationExpiry } from "@/lib/project-invitations";
import { PROJECT_ACCESS_LABELS, PROJECT_PERMISSION_LABELS } from "@/lib/project-access";
import { ProjectLoading } from "@/app/components/project-loading";
import { StatusNotice } from "@/app/components/status-notice";
import { accountButtonClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { LogIn, UserPlus } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAcceptanceGate } from "@/lib/legal-gate";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";
import { inviteAccountSwitchPath } from "@/lib/invite-sign-out";
import { InviteSwitchAccountForm } from "./switch-account-form";

export const metadata: Metadata = { title: "Project invite · DrashX", robots: { index: false, follow: false } };

type Props = { params: Promise<{ token: string }>; searchParams: Promise<Record<string,string|string[]|undefined>> };
export default function InvitePage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<ProjectLoading view="invite" />}>
      <Invite params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Invite({ params, searchParams }: Props) {
  const [{ token },query] = await Promise.all([params,searchParams]);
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
          Log in or register with the email address this invite was sent to. The invite is
          accepted by the invited account after it agrees to the current Terms and Privacy Policy.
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

  const preview=await supabase.rpc("project_invite_link_state",{p_token:token});
  const invite=preview.error?null:decodeInvitationLinkState(preview.data);
  if(invite?.requiresConfirmation){
    const creditOptions=await loadInviteCreditOptions(supabase);
    return <main className="mx-auto grid w-full max-w-md content-start gap-4 px-6 py-8 sm:py-16">
      <div className={pageBackTitleRowClass}><PageBackLink href="/projects" label="Back to projects"/><h1 className="text-2xl font-semibold">Project invitation</h1></div>
      <section className="grid min-w-0 gap-2 rounded-2xl bg-md-surface-container p-4">
        <h2 className="text-lg font-semibold wrap-anywhere" dir="auto">{invite.projectTitle}</h2>
        <p className="text-sm text-fg-secondary">{PROJECT_ACCESS_LABELS[invite.accessLevel]} · Expires {formatInvitationExpiry(invite.expiresAt)}</p>
        {invite.accessLevel==="custom"&&<p className="text-sm text-fg-secondary">{invite.permissions.length?invite.permissions.map(x=>PROJECT_PERMISSION_LABELS[x]).join(", "):"Read-only access"}</p>}
        <p className="text-sm">Review the access and choose whether you want to join.</p>
        <ProjectInvitationResponse kind="email" id={invite.id} revision={invite.revision} creditOptions={creditOptions}/>
      </section>
    </main>;
  }
  // Older token links stay compatible. New database links refuse
  // automatic acceptance and require the explicit action above.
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
      <StatusNotice tone="error">{query.switch==="failed"?"Couldn’t switch accounts. Try again.":"This invite could not be accepted. Check that you’re signed in with the invited email, or ask the project owner for a fresh link."}</StatusNotice>
      {inviteAccountSwitchPath(next)&&<InviteSwitchAccountForm next={next}/>}
    </main>
  );
}
