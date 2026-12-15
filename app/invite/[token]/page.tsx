import { StatusNotice } from "@/app/components/status-notice";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { NotConfigured } from "@/app/components/not-configured";
import { loadAcceptanceGate } from "@/lib/legal-gate";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export default function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-md px-6 py-16">Loading…</main>}>
      <Invite params={params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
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
          accepted after that account agrees to the current Terms and Privacy Policy.
        </p>
        <div className="flex flex-wrap items-center gap-x-4 text-sm">
          <Link className="inline-flex min-h-11 min-w-11 items-center underline" href={`/login?next=${encodeURIComponent(next)}`}>
            Log in
          </Link>
          <Link className="inline-flex min-h-11 min-w-11 items-center underline" href={`/register?next=${encodeURIComponent(next)}`}>
            Register
          </Link>
        </div>
      </main>
    );
  }

  const gate = await loadAcceptanceGate(supabase, user.id);
  if (gate.state === "pending") {
    redirect(`/legal/accept?next=${encodeURIComponent(next)}`);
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
      <h1 className="text-2xl font-semibold">Invite</h1>
      <StatusNotice tone="error">This invite could not be accepted. Check that you’re signed in with the invited email, or ask the project owner for a fresh link.</StatusNotice>
      <Link href="/projects" className="inline-flex min-h-11 w-fit items-center text-sm underline">
        Back to projects
      </Link>
    </main>
  );
}
