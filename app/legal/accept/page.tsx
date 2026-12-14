import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Scale } from "lucide-react";
import { acceptLegal } from "@/app/actions/legal";
import { LegalAgreement } from "@/app/components/legal-agreement";
import { LegalFormError } from "@/app/components/legal-form-error";
import { NotConfigured } from "@/app/components/not-configured";
import { pathAfterAcceptance, requiredDocuments } from "@/lib/legal";
import { loadAcceptanceGate } from "@/lib/legal-gate";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: "Accept the terms · DrashX",
  description: "Accept the current Terms of Service and Privacy Policy to continue.",
};

export default async function AcceptLegalPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const next = pathAfterAcceptance(typeof params.next === "string" ? params.next : null);
  const error = typeof params.error === "string" ? params.error : "";

  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="text-[28px] font-semibold leading-[1.25]">Accept the terms</h1>
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) {
    redirect(`/login?next=${encodeURIComponent(`/legal/accept?next=${next}`)}`);
  }

  const gate = await loadAcceptanceGate(supabase, user.id);
  if (gate.state === "current") redirect(next);

  const documents = gate.state === "pending" ? gate.pending : requiredDocuments();

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-3">
        <Scale aria-hidden="true" strokeWidth={1.5} className="size-6" />
        <h1 className="text-[28px] font-semibold leading-[1.25]">Accept the terms</h1>
        <p className="text-base leading-[1.65]">
          Read the current documents, then tick the box. Project invites wait until this is done.
        </p>
      </header>
      <ul className="flex flex-col">
        {documents.map((doc) => (
          <li key={doc.slug}>
            <Link
              href={`/legal/${doc.slug}`}
              className="inline-flex min-h-11 items-center text-sm underline underline-offset-4"
            >
              {doc.title} · version {doc.version}
            </Link>
          </li>
        ))}
      </ul>
      {error === "terms" ? (
        <LegalFormError>Tick the box to accept the Terms and Privacy Policy.</LegalFormError>
      ) : null}
      {error === "save" ? (
        <LegalFormError>The acceptance could not be saved. Try again.</LegalFormError>
      ) : null}
      {error === "not-configured" ? <NotConfigured /> : null}
      <form action={acceptLegal} className="flex flex-col gap-4">
        <input type="hidden" name="next" value={next} />
        <LegalAgreement />
        <button
          type="submit"
          className="inline-flex min-h-11 items-center justify-center rounded-md bg-foreground px-4 text-sm font-medium text-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-foreground"
        >
          Accept terms
        </button>
      </form>
    </main>
  );
}
