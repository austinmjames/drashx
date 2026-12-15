import { BookOpen, Compass, FilePenLine, FolderOpen, LogIn, Printer, UserPlus, UsersRound } from "lucide-react";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";
import { Skeleton } from "./components/skeleton";
import { JsonLd } from "./components/json-ld";
import { homeDescription, publicMetadata, websiteData } from "@/lib/public-seo";
import Link from "next/link";
import { Suspense } from "react";
import { NotConfigured } from "./components/not-configured";
import { greekFont, hebrewFont } from "@/lib/fonts";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export const metadata = publicMetadata("DrashX | Read and write Bible commentary", homeDescription, "/");

const points = [
  {
    icon: BookOpen,
    title: "Read the text",
    body: "The Hebrew Tanakh and the Greek New Testament, chapter by chapter, with an English translation beside the original. A new project starts from the JPS 1917 for the Tanakh and the World English Bible for the New Testament.",
  },
  {
    icon: FilePenLine,
    title: "Write the commentary",
    body: "Several notes on each verse, in the order you choose, each with its own footnotes. The note stays attached to the verse it explains.",
  },
  {
    icon: UsersRound,
    title: "Invite collaborators",
    body: "Invite people by email. View access reads the project. Edit access can change the translation, the commentary, and the order of the notes.",
  },
  {
    icon: Printer,
    title: "Export a hardcover",
    body: "When the book is ready, export a print-ready KDP hardcover at 7 × 10 inches, with the translation, the original text, and the commentary in the combination you need.",
  },
] as const;

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-12 px-4 py-10 sm:px-6 sm:py-20">
      <JsonLd value={websiteData()} />
      <header className="flex flex-col gap-5">
        <p className="text-xs tracking-[0.22em] text-fg-secondary">A Biblical commentary workshop</p>
        <h1 className="max-w-xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl">
          Write on the verse, together.
        </h1>
        <p className="max-w-2xl text-lg leading-8 text-fg-primary">
          DrashX is a collaborative Biblical commentary. A project holds the books you are
          working on. Each verse keeps its Hebrew or Greek, an English translation the project
          can edit, and the notes you write with the people you invite.
        </p>
        <Suspense
          fallback={
            <div className="flex flex-wrap gap-3" aria-hidden>
              {[112, 92, 88, 100].map((width) => (
                <div key={width} style={{ width }}>
                  <Skeleton className="h-11 w-full overflow-hidden !rounded-full" />
                </div>
              ))}
            </div>
          }
        >
          <HomeActions />
        </Suspense>
      </header>

      <Suspense fallback={null}>
        <ConfiguredNote />
      </Suspense>

      <section className="grid gap-8 border-t border-border-strong pt-10 sm:grid-cols-2">
        {points.map((point) => (
          <div key={point.title} className="flex flex-col gap-2 rounded-2xl border border-border-strong bg-surface-elevated p-4">
            <point.icon aria-hidden="true" className="size-5" strokeWidth={1.5} />
            <h2 className="text-base font-semibold">{point.title}</h2>
            <p className="text-sm leading-6 text-fg-secondary-elevated">{point.body}</p>
          </div>
        ))}
      </section>

      <section className="flex flex-col gap-8 border-t border-border-strong pt-10">
        <h2 className="text-base font-semibold">From the text</h2>
        <figure className="flex flex-col gap-3">
          <figcaption className="text-xs tracking-wide text-fg-secondary">
            Genesis 1:1 · Hebrew · JPS 1917
          </figcaption>
          <blockquote
            dir="rtl"
            lang="he"
            className={`${hebrewFont.className} text-right text-2xl leading-loose text-balance`}
          >
            בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃
          </blockquote>
          <p className="text-sm leading-6 text-fg-secondary">
            In the beginning God created the heaven and the earth.
          </p>
        </figure>
        <figure className="flex flex-col gap-3">
          <figcaption className="text-xs tracking-wide text-fg-secondary">
            Matthew 1:1 · Greek · World English Bible
          </figcaption>
          <blockquote
            lang="grc"
            dir="ltr"
            className={`${greekFont.className} text-xl leading-9`}
          >
            Βίβλος γενέσεως Ἰησοῦ χριστοῦ υἱοῦ Δαυὶδ υἱοῦ Ἀβραάμ.
          </blockquote>
          <p className="text-sm leading-6 text-fg-secondary">
            The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.
          </p>
        </figure>
      </section>
    </main>
  );
}

async function HomeActions() {
  const configured = supabaseEnv().configured;
  const { user } = configured ? await currentUser() : { user: null };

  return (
    <div className="flex flex-wrap items-center gap-3">
      {user ? (
        <Link href="/projects" className={accountButtonClass}>
          <FolderOpen aria-hidden="true" className="size-4" /> Your projects
        </Link>
      ) : (
        <>
          <Link href="/register" className={accountButtonClass}>
            <UserPlus aria-hidden="true" className="size-4" /> Register
          </Link>
          <Link href="/login" className={accountSecondaryButtonClass}>
            <LogIn aria-hidden="true" className="size-4" /> Log in
          </Link>
        </>
      )}
      <Link href="/read/genesis/1" className={accountSecondaryButtonClass}>
        <BookOpen aria-hidden="true" className="size-4" /> Read
      </Link>
      <Link href="/browse" className={accountSecondaryButtonClass}>
        <Compass aria-hidden="true" className="size-4" /> Browse
      </Link>
      {user?.email && <span className="min-w-0 wrap-anywhere text-sm text-fg-secondary">{user.email}</span>}
    </div>
  );
}

async function ConfiguredNote() {
  if (supabaseEnv().configured) return null;
  return <NotConfigured />;
}
