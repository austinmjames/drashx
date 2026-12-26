import { FormLock } from "@/app/components/form-lock";
import { ImportMyWorkLink } from "../import/import-link";
import { PageHeader } from "@/app/components/page-header";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { RedirectErrorToast } from "@/app/components/action-toast";
import { FolderPlus } from "lucide-react";
import { accountButtonClass, accountControlClass } from "@/app/components/account-fields";
import { LegalFormError } from "@/app/components/legal-form-error";
import { ProjectLoading } from "@/app/components/project-loading";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { createProject } from "@/app/actions/projects";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { projectCreationHref } from "@/lib/project-passage";
import {parseSectionTarget,sectionProjectCreationHref} from "@/lib/project-section-translation";
import {readSection,sectionTranslationAvailable} from "@/lib/section-reader";
import { projectCreationPassage } from "@/lib/project-creation-passage";
import { currentUser } from "@/lib/supabase/server";
import { decodeStartTranslations } from "@/lib/start-translations";
import { StartFrom } from "./start-from";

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
  const { supabase, user } = await currentUser();
  const from = projectCreationPassage(params.book, params.chapter, params.v);
  const sectionRequested=params.sectionWork!==undefined||params.sectionPath!==undefined||params.error==="invalidSection";
  const section=parseSectionTarget(params.sectionWork,params.sectionPath);
  if (!user) redirect(`/login?next=${encodeURIComponent(section?sectionProjectCreationHref(section.work,section.segments):projectCreationHref(from))}`);
  const loaded=section?await readSection(section.work,section.segments,1):null;
  const eligible=loaded?.kind==="ok"&&loaded.node&&await sectionTranslationAvailable(loaded.node.id)?loaded:null;

  // Your own named translations. Empty unless import and named translations are on and you have Pro.
  const starts = sectionRequested || !supabase ? [] : decodeStartTranslations((await supabase.rpc("my_start_translations")).data);

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-4 py-8 sm:px-6 sm:py-16">
      <PageHeader title="New project" back={{href:"/projects",label:"Back to projects"}} actions={!sectionRequested&&<Suspense fallback={null}><ImportMyWorkLink/></Suspense>}/>
      {sectionRequested&&!eligible&&<LegalFormError>The requested original source is not available for a translation project.</LegalFormError>}
      {eligible&&<p className="text-sm text-fg-secondary">Starting source: {eligible.work.title} · {eligible.node?.title}</p>}
      {params.error === "invalid" ? <LegalFormError>Enter a project name.</LegalFormError> : null}
      {params.error === "changed" ? <LegalFormError>That translation changed. Choose it again.</LegalFormError> : null}
      {params.error === "save" ? <LegalFormError>The project could not be saved. Please try again.</LegalFormError> : null}
      {params.error === "save" && params.saveFailed === "1"
        ? <RedirectErrorToast message="The project could not be saved. Try again." parameter="saveFailed" />
        : null}
        <form action={createProject} className="flex flex-col gap-4">
          {section&&eligible&&<><input type="hidden" name="sectionWork" value={section.work}/><input type="hidden" name="sectionPath" value={section.segments.join("/")}/></>}
          {!sectionRequested&&from && <>
            <input type="hidden" name="book" value={from.book} />
            <input type="hidden" name="chapter" value={from.chapter} />
            {from.verse && <input type="hidden" name="v" value={from.verse} />}
          </>}
          <FormLock><label className="grid gap-1 text-sm font-medium">
            Project name
            <input name="title" required className={accountControlClass} />
          </label>
          <label className="grid gap-1 text-sm font-medium">
            Description (optional)
            <textarea name="description" rows={3} className={`${accountControlClass} py-2`} />
          </label>
          {starts.length > 0 && <StartFrom choices={starts} />}</FormLock>
          <PendingSubmitButton disabled={sectionRequested&&!eligible} className={`${accountButtonClass} w-fit`} pendingLabel="Creating project…"><FolderPlus aria-hidden="true" className="size-4" /> Create project</PendingSubmitButton>
        </form>
    </main>
  );
}
