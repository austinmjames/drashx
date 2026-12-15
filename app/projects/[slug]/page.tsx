import { StatusNotice } from "@/app/components/status-notice";
import { FilePenLine, Languages } from "lucide-react";
import { accountSecondaryButtonClass } from "@/app/components/account-fields";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  changeMemberRole,
  inviteMember,
  removeMember,
  revokeInvite,
  updateProject,
} from "@/app/actions/projects";
import { BookPicker, type CatalogBook } from "@/app/projects/book-picker";
import { CopyLink } from "@/app/components/copy-link";
import { NotConfigured } from "@/app/components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

const fieldClass =
  "rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export default function ProjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Suspense fallback={<main className="mx-auto w-full max-w-2xl px-6 py-16">Loading…</main>}>
      <ProjectDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function ProjectDetail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug } = await params;
  const query = await searchParams;
  if (!supabaseEnv().configured) {
    return (
      <main className="mx-auto w-full max-w-2xl px-6 py-16">
        <NotConfigured />
      </main>
    );
  }

  const { supabase, user } = await currentUser();
  if (!supabase || !user) redirect(`/login?next=/projects/${slug}`);
  await supabase.rpc("accept_my_invites");

  const { data: project } = await supabase
    .from("projects")
    .select("id, slug, title, description, owner_id")
    .eq("slug", slug)
    .maybeSingle();
  if (!project) notFound();

  const { data: membership } = await supabase
    .from("project_members")
    .select("role")
    .eq("project_id", project.id)
    .eq("user_id", user.id)
    .maybeSingle();
  if (!membership) notFound();

  const role = membership.role as string;
  const canEdit = role === "owner" || role === "editor";
  const isOwner = role === "owner";

  const { data: links } = await supabase
    .from("project_books")
    .select("book_id")
    .eq("project_id", project.id);
  const selectedIds = new Set((links ?? []).map((link) => link.book_id as number));

  if (canEdit) {
    for (const bookId of selectedIds) {
      await supabase.rpc("seed_project_book", {
        p_project_id: project.id,
        p_book_id: bookId,
      });
    }
  }

  const { data: works } = await supabase.from("works").select("id, title, sort_order").order("sort_order");
  const { data: books } = await supabase
    .from("books")
    .select("id, title, osis_code, sort_order, work_id, slug")
    .order("sort_order");
  const catalog: CatalogBook[] = (books ?? []).map((book) => ({
    id: book.id as number,
    title: book.title as string,
    osisCode: book.osis_code as string,
    sortOrder: book.sort_order as number,
    workId: book.work_id as number,
    workTitle: (works ?? []).find((work) => work.id === book.work_id)?.title ?? "Books",
  }));
  const attached = catalog.filter((book) => selectedIds.has(book.id));

  const { data: members } = await supabase
    .from("project_members")
    .select("user_id, role")
    .eq("project_id", project.id);
  const { data: invites } = isOwner
    ? await supabase
        .from("project_invites")
        .select("id, email, role, token, expires_at")
        .eq("project_id", project.id)
        .is("accepted_at", null)
        .order("created_at", { ascending: false })
    : { data: [] };

  const invited = typeof query.invited === "string" ? query.invited : "";
  const error = typeof query.error === "string" ? query.error : "";

  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-16">
      <div className="flex flex-col gap-2">
        <Link href="/projects" className="inline-flex min-h-11 w-fit items-center text-sm underline">
          All projects
        </Link>
        <h1 className="break-words text-2xl font-semibold">{project.title}</h1>
        <p className="text-sm capitalize text-zinc-500">{role}</p>
        {project.description ? (
          <p className={`break-words text-sm leading-6 ${canEdit ? "md:hidden" : ""}`}>{project.description}</p>
        ) : null}
      </div>

      {error ? (
        <StatusNotice tone={error === "books" || error === "seed" ? "warning" : "error"}>
          {error === "forbidden"
            ? "You do not have edit access for that change."
            : error === "invalid"
              ? "Keep a name and at least one book."
              : error === "books"
                ? "The project exists, but its books couldn’t be set up."
                : error === "seed"
                  ? "The project and books were saved, but some starting translations couldn’t be loaded."
                  : "The change could not be saved. Try again."}
        </StatusNotice>
      ) : query.created === "1" && canEdit ? (
        <StatusNotice tone="success">Project created. Pick a book to start writing.</StatusNotice>
      ) : null}

      {attached.length > 0 && (
        <section aria-labelledby="project-writing" className="flex flex-col gap-3">
          <h2 id="project-writing" className="font-display text-lg font-semibold">{canEdit ? "Write by book" : "Read by book"}</h2>
          <ul className="grid gap-3">
            {attached.map((book) => {
              const bookSlug = (books ?? []).find((row) => row.id === book.id)?.slug;
              return (
                <li key={book.id} className="grid gap-2 rounded-2xl border border-border-strong bg-surface-elevated p-3">
                  <h3 className="min-w-0 wrap-anywhere text-sm font-semibold">{book.title}</h3>
                  <div className="flex flex-wrap gap-2">
                    <Link className={accountSecondaryButtonClass} href={`/projects/${encodeURIComponent(slug)}/commentary/${encodeURIComponent(book.osisCode)}/1`} aria-label={`Commentary for ${book.title}`}>
                      <FilePenLine aria-hidden="true" className="size-4 shrink-0" /> Commentary
                    </Link>
                    {bookSlug && (
                      <Link className={accountSecondaryButtonClass} href={`/projects/${encodeURIComponent(slug)}/english/${encodeURIComponent(bookSlug)}/1`} aria-label={`${canEdit ? "Edit translation" : "Read translation"} for ${book.title}`}>
                        <Languages aria-hidden="true" className="size-4 shrink-0" /> {canEdit ? "Edit translation" : "Translation"}
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canEdit ? (
        <p className="text-sm text-fg-secondary md:hidden">Project and member settings are read-only on phones.</p>
      ) : null}



      {canEdit ? (
        <form action={updateProject} className="hidden flex-col gap-4 md:flex">
          <input type="hidden" name="slug" value={project.slug} />
          <label className="flex flex-col gap-1 text-sm">
            Name
            <input name="title" required defaultValue={project.title} className={fieldClass} />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            Description
            <textarea
              name="description"
              rows={3}
              defaultValue={project.description}
              className={fieldClass}
            />
          </label>
          <BookPicker books={catalog} selected={attached.map((book) => book.osisCode)} />
          <button type="submit" className="w-fit rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
            Save
          </button>
        </form>
      ) : null}
      <section className={`flex flex-col gap-2 ${canEdit ? "md:hidden" : ""}`}>
        <h2 className="text-sm font-medium">Books</h2>
        <ul className="text-sm leading-6">
          {attached.map((book) => (
            <li key={book.id}>{book.title}</li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3">
        <h2 className="text-sm font-medium">People</h2>
        <ul className="flex flex-col gap-3">
          {(members ?? []).map((member) => {
            const memberId = member.user_id as string;
            const memberRole = member.role as string;
            const isSelf = memberId === user.id;
            return (
              <li key={memberId} className="flex flex-wrap items-center gap-3 text-sm">
                <span className="capitalize">
                  {memberRole}
                  {isSelf ? " (you)" : ""}
                </span>
                {isOwner && memberRole !== "owner" ? (
                  <>
                    <form action={changeMemberRole} className="hidden items-center gap-2 md:flex">
                      <input type="hidden" name="slug" value={project.slug} />
                      <input type="hidden" name="userId" value={memberId} />
                      <select name="role" defaultValue={memberRole} className={fieldClass}>
                        <option value="editor">Edit</option>
                        <option value="viewer">View</option>
                      </select>
                      <button type="submit">Change</button>
                    </form>
                    <form action={removeMember} className="hidden md:block">
                      <input type="hidden" name="slug" value={project.slug} />
                      <input type="hidden" name="userId" value={memberId} />
                      <button type="submit">Remove</button>
                    </form>
                  </>
                ) : null}
              </li>
            );
          })}
        </ul>
      </section>

      {isOwner ? (
        <section className="flex flex-col gap-4">
          <h2 className="text-sm font-medium">Invites</h2>
          <p className="hidden text-sm leading-6 text-zinc-600 md:block dark:text-zinc-400">
            No email is sent. Copy the link and give it to them, or wait until they register or
            log in with this address. The invite is accepted automatically when that email signs in.
          </p>
          <form action={inviteMember} className="hidden flex-wrap items-end gap-3 md:flex">
            <input type="hidden" name="slug" value={project.slug} />
            <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm">
              Email
              <input name="email" type="email" required className={fieldClass} />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              Access
              <select name="role" defaultValue="viewer" className={fieldClass}>
                <option value="viewer">View</option>
                <option value="editor">Edit</option>
              </select>
            </label>
            <button type="submit" className="rounded border border-zinc-300 px-3 py-2 text-sm dark:border-zinc-700">
              Create link
            </button>
          </form>
          {invited ? (
            <div className="hidden flex-col gap-2 rounded border border-zinc-200 p-3 md:flex dark:border-zinc-800">
              <p className="text-sm">Give them this link:</p>
              <input readOnly value={invited} className={fieldClass} />
              <CopyLink url={invited} />
            </div>
          ) : null}
          <ul className="flex flex-col gap-2">
            {(invites ?? []).map((invite) => (
              <li key={invite.id} className="flex min-w-0 items-center justify-between gap-3 text-sm">
                <span className="min-w-0 [overflow-wrap:anywhere]">
                  {invite.email} · {invite.role === "editor" ? "Edit" : "View"}
                </span>
                <form action={revokeInvite} className="hidden shrink-0 md:block">
                  <input type="hidden" name="slug" value={project.slug} />
                  <input type="hidden" name="inviteId" value={String(invite.id)} />
                  <button type="submit">Revoke</button>
                </form>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}
