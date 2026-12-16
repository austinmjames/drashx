import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { RedirectErrorToast } from "@/app/components/action-toast";
import { ArrowLeft, FolderPlus } from "lucide-react";
import { accountButtonClass, accountControlClass, accountSecondaryButtonClass } from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { ProjectLoading } from "@/app/components/project-loading";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createProject } from "@/app/actions/projects";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { projectCreationHref } from "@/lib/project-passage";
import { projectCreationPassage } from "@/lib/project-creation-passage";
import { currentUser } from "@/lib/supabase/server";

export default function NewProjectPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<ProjectLoading view="create" />}>
      <NewProject searchParams={searchParams} />
    </Suspense>
  );
}

async function NewProject({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <NotConfigured />
      </main>
    );
  }
  const { user } = await currentUser();
  const from = projectCreationPassage(params.book, params.chapter, params.v);
  if (!user) redirect(`/login?next=${encodeURIComponent(projectCreationHref(from))}`);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:px-6 sm:py-16">
      <Link href="/projects" className={`${accountSecondaryButtonClass} w-fit`}>
        <ArrowLeft aria-hidden="true" className="size-4" /> Back to projects
      </Link>
      <h1 className="font-display text-[28px] font-semibold">New project</h1>
      {params.error === "invalid" ? <LegalFormError>Enter a project name.</LegalFormError> : null}
      {params.error === "save" ? <LegalFormError>The project could not be saved. Please try again.</LegalFormError> : null}
      {params.error === "save" && params.saveFailed === "1"
        ? <RedirectErrorToast message="The project could not be saved. Try again." parameter="saveFailed" />
        : null}
        <form action={createProject} className="flex flex-col gap-4">
          {from && <>
            <input type="hidden" name="book" value={from.book} />
            <input type="hidden" name="chapter" value={from.chapter} />
            {from.verse && <input type="hidden" name="v" value={from.verse} />}
          </>}
          <label className="grid gap-1 text-sm font-medium">
            Project name
            <input name="title" required className={accountControlClass} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Description (optional)
            <textarea name="description" rows={3} className={`${accountControlClass} py-2`} />
          </label>
          <p className="text-sm text-fg-secondary">Use any available book in your project. Choose what to include when you export.</p>
          <PendingSubmitButton className={`${accountButtonClass} w-fit`} pendingLabel="Creating project…"><FolderPlus aria-hidden="true" className="size-4" /> Create project</PendingSubmitButton>
        </form>
    </main>
  );
}
