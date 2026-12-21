import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import { FormSelectMenu } from "@/app/components/select-menu";
import { PendingSubmitButton } from "@/app/components/pending-submit-button";
import { StatusNotice } from "@/app/components/status-notice";
import { PROJECT_TRANSLATION_BASES, parseProjectTranslationBase, projectTranslationBaseLabel, type ProjectTranslationSettings } from "@/lib/project-translation-base";
import { currentUser } from "@/lib/supabase/server";

async function chooseTranslation(slug: string, form: FormData) {
  "use server";
  const href = `/projects/${encodeURIComponent(slug)}`;
  const choice = parseProjectTranslationBase(form.get("edition"));
  if (!choice) redirect(href + "?tab=settings&translation=error#project-translation");
  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect("/login?next=" + encodeURIComponent(href));
  const { data: project } = await supabase.from("projects").select("id").eq("slug", slug).maybeSingle();
  if (!project) redirect("/projects");
  const { data, error } = await supabase.rpc("choose_project_translation", { p_project: project.id, p_edition: choice });
  revalidatePath(href);
  redirect(href + `?tab=settings&translation=${error ? "error" : data ? "saved" : "locked"}#project-translation`);
}

export function TranslationSettings({ slug, settings, owner, result }: {
  slug: string; settings: ProjectTranslationSettings; owner: boolean; result: unknown;
}) {
  return <section id="project-translation" className="grid gap-2" aria-labelledby="project-translation-title">
    <h2 id="project-translation-title" className="font-semibold">Project base translation</h2>
    {settings.locked || !owner ? <p className="text-sm">{projectTranslationBaseLabel(settings.edition)}</p> :
      <form action={chooseTranslation.bind(null, slug)} className="grid gap-3">
        <div className="grid gap-1 text-sm">
          <span>Base edition</span>
          <FormSelectMenu key={settings.edition} label="Base edition" name="edition" fullWidth initial={settings.edition} descriptionId="project-translation-help"
            options={PROJECT_TRANSLATION_BASES.map(edition=>({value:edition.key,label:edition.label}))}/>
        </div>
        <PendingSubmitButton pendingLabel="Saving translation…" className={`${accountSecondaryButtonClass} w-fit`}>Save base translation</PendingSubmitButton>
      </form>}
    <p id="project-translation-help" className="text-sm text-fg-secondary">
      {settings.locked ? "Locked after the first saved edit." : "The project owner can change this until the first saved edit."}
      {" "}Comparisons are personal and never change the project.
    </p>
    {result === "saved" && <StatusNotice tone="success">Base translation saved.</StatusNotice>}
    {result === "locked" && <StatusNotice tone="warning">The first edit was saved before the base could change.</StatusNotice>}
    {result === "error" && <StatusNotice tone="error">The base translation could not be changed.</StatusNotice>}
  </section>;
}
