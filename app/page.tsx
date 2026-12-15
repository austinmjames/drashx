import {
  ArrowDownRight, ArrowRight, BookOpen, FilePenLine, FolderPlus, Languages, ScanText, UsersRound,
} from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { JsonLd } from "./components/json-ld";
import { DxMonogram } from "./components/dx-monogram";
import { accountButtonClass, accountSecondaryButtonClass } from "./components/account-fields";
import { NotConfigured } from "./components/not-configured";
import { Skeleton } from "./components/skeleton";
import { greekFont, hebrewFont } from "@/lib/fonts";
import { homeDescription, publicMetadata, websiteData } from "@/lib/public-seo";
import { currentProjectResume } from "@/lib/project-resume";
import { supabaseEnv } from "@/lib/supabase/env";
import { currentUser } from "@/lib/supabase/server";

export const metadata = publicMetadata("DrashX | Read and write Bible commentary", homeDescription, "/");

const stops = [
  { id: "read", label: "Read", icon: BookOpen },
  { id: "study", label: "Study", icon: ScanText },
  { id: "write", label: "Write", icon: FilePenLine },
  { id: "collaborate", label: "Collaborate", icon: UsersRound },
] as const;

const shell = "mx-auto w-full max-w-6xl px-4 sm:px-6";
const panel = "scroll-mt-40 overflow-hidden rounded-[1.75rem] border border-border-strong bg-surface-elevated p-5 sm:p-8";
const windowCard = "rounded-2xl border border-border-strong bg-surface text-fg-primary";

export default function Home() {
  return (
    <main id="main" className="flex w-full flex-1 flex-col">
      <JsonLd value={websiteData()} />
      <section aria-labelledby="drashx-hero" className="border-b border-border-subtle bg-surface-elevated">
        <div className={`${shell} grid justify-items-center gap-5 pt-10 text-center sm:gap-6 sm:pt-16 lg:pt-20`}>
          <DxMonogram className="h-10 w-[3.75rem] sm:h-12 sm:w-[4.5rem]" />
          <p className="text-sm font-semibold uppercase tracking-[0.15em] text-fg-secondary-elevated">A workspace for Bible study</p>
          <h1 id="drashx-hero" className="max-w-4xl text-balance text-[clamp(2.65rem,8vw,6.25rem)] leading-[0.98] font-semibold tracking-[-0.065em]">
            Read deeply.<br />Write together.
          </h1>
          <p className="max-w-xl text-pretty text-base leading-relaxed text-fg-secondary-elevated sm:text-xl">
            Study Scripture in Hebrew and Greek, then write verse-by-verse commentary and refine your English translation in a shared project.
          </p>
          <div className="flex w-full flex-wrap items-center justify-center gap-2 sm:gap-3">
            <Suspense fallback={<Skeleton className="h-11 w-36" />}>
              <ProjectAction />
            </Suspense>
            <Link href="/browse" className={accountSecondaryButtonClass}>
              <BookOpen aria-hidden="true" className="size-4" /> Browse texts
            </Link>
          </div>
          <figure className="mt-3 w-full max-w-5xl overflow-hidden rounded-t-[1.5rem] border border-b-0 border-border-strong bg-surface text-left shadow-xl shadow-foreground/5 sm:mt-7 sm:rounded-t-[2.25rem]">
            <figcaption className="flex flex-wrap items-center justify-between gap-2 border-b border-border-strong px-4 py-3 text-sm font-medium sm:px-6">
              <span className="inline-flex items-center gap-2"><BookOpen aria-hidden="true" className="size-4" /> Genesis 1</span>
              <span className="inline-flex items-center gap-2 text-fg-secondary"><Languages aria-hidden="true" className="size-4" /> Hebrew + English</span>
            </figcaption>
            <div className="grid gap-0 md:grid-cols-[1.4fr_1fr]">
              <div className="grid gap-3 px-4 py-6 sm:px-8 sm:py-8">
                <p className="text-xs font-semibold tracking-wider text-fg-secondary">GENESIS 1:1</p>
                <blockquote className={`${hebrewFont.className} text-[clamp(1.25rem,3vw,2.3rem)] leading-relaxed`} lang="he" dir="rtl">
                  בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים אֵ֥ת הַשָּׁמַ֖יִם וְאֵ֥ת הָאָֽרֶץ׃
                </blockquote>
                <p className="leading-relaxed text-fg-primary">In the beginning God created the heaven and the earth.</p>
                <span className="text-xs text-fg-secondary">English: JPS 1917</span>
              </div>
              <div className="grid content-start gap-3 border-t border-border-strong bg-surface-elevated px-4 py-4 sm:px-6 md:border-t-0 md:border-s md:py-8">
                <span className="inline-flex items-center gap-2 text-sm font-semibold"><FilePenLine aria-hidden="true" className="size-4" /> Sample commentary</span>
                <p className="text-sm leading-relaxed text-fg-secondary-elevated">How does the opening phrase shape the way we read what follows?</p>
              </div>
            </div>
          </figure>
        </div>
      </section>

      <div className={`${shell} py-8 sm:py-12`}>
        <nav aria-label="Explore DrashX features" className="grid grid-cols-2 gap-2 rounded-[1.5rem] border border-border-strong bg-surface-elevated p-2 min-[420px]:grid-cols-4">
          {stops.map(({ id, label, icon: Icon }) => (
            <a key={id} href={`#${id}`} className="flex min-h-14 items-center justify-center gap-2 rounded-xl bg-surface px-2 text-sm font-semibold hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus-ring">
              <Icon aria-hidden="true" className="size-5 shrink-0" strokeWidth={1.6} />{label}
            </a>
          ))}
        </nav>

        <div className="mt-9 grid gap-4 md:grid-cols-2">
          <section id="read" className={panel} aria-labelledby="read-title">
            <BookOpen aria-hidden="true" className="mb-5 size-8" strokeWidth={1.5} />
            <h2 id="read-title" className="text-balance text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Stay close to the text.</h2>
            <p className="mt-3 leading-relaxed text-fg-secondary-elevated">Read the Hebrew Tanakh and Greek New Testament alongside their English translations. On a phone the text stacks so you can stay in the verse.</p>
            <figure className={`${windowCard} mt-6 grid gap-3 p-4`}>
              <figcaption className="text-xs font-semibold text-fg-secondary">Matthew 1:1 · Greek</figcaption>
              <blockquote className={`${greekFont.className} text-xl leading-relaxed`} lang="grc">Βίβλος γενέσεως Ἰησοῦ χριστοῦ υἱοῦ Δαυὶδ υἱοῦ Ἀβραάμ.</blockquote>
              <p className="text-sm text-fg-secondary">The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.</p>
            </figure>
            <Link href="/read/matthew/1" className={`${accountSecondaryButtonClass} mt-5`}>Read Matthew <ArrowDownRight aria-hidden="true" className="size-4" /></Link>
          </section>
          <section id="study" className={panel} aria-labelledby="study-title">
            <ScanText aria-hidden="true" className="mb-5 size-8" strokeWidth={1.5} />
            <h2 id="study-title" className="text-balance text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Tap a word. Go deeper.</h2>
            <p className="mt-3 leading-relaxed text-fg-secondary-elevated">Open word study right in the chapter to see pronunciation, structure, glosses and references.</p>
            <figure className={`${windowCard} mt-6 grid gap-2 p-4`}>
              <figcaption className="text-xs font-semibold text-fg-secondary">Example · Word study</figcaption>
              <span className={`${hebrewFont.className} block text-2xl`} lang="he" dir="rtl">בָּרָא</span>
              <dl className="grid gap-2 text-sm"><div><dt className="font-semibold">Pronunciation</dt><dd>bārāʾ</dd></div><div><dt className="font-semibold">Gloss</dt><dd>create</dd></div></dl>
            </figure>
            <Link href="/read/genesis/1" className={`${accountSecondaryButtonClass} mt-5`}>Try word study <ArrowDownRight aria-hidden="true" className="size-4" /></Link>
          </section>
          <section id="write" className={panel} aria-labelledby="write-title">
            <FilePenLine aria-hidden="true" className="mb-5 size-8" strokeWidth={1.5} />
            <h2 id="write-title" className="text-balance text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Write where the verse lives.</h2>
            <p className="mt-3 leading-relaxed text-fg-secondary-elevated">Keep commentary and footnotes attached to the verse they explain. Refine a project&apos;s English without changing the base text.</p>
            <div className={`${windowCard} mt-6 grid divide-y divide-border-strong`}>
              <p className="flex items-center gap-3 p-4"><FilePenLine aria-hidden="true" className="size-5 shrink-0" /> <span>Add commentary</span></p>
              <p className="flex items-center gap-3 p-4"><Languages aria-hidden="true" className="size-5 shrink-0" /> <span>Edit project translation</span></p>
            </div>
          </section>
          <section id="collaborate" className={panel} aria-labelledby="collaborate-title">
            <UsersRound aria-hidden="true" className="mb-5 size-8" strokeWidth={1.5} />
            <h2 id="collaborate-title" className="text-balance text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">Make room for another reader.</h2>
            <p className="mt-3 leading-relaxed text-fg-secondary-elevated">Invite collaborators into a project. Give them permission to read your work or edit it alongside you.</p>
            <div className={`${windowCard} mt-6 grid divide-y divide-border-strong`}>
              <p className="flex items-center gap-3 p-4"><BookOpen aria-hidden="true" className="size-5 shrink-0" /> <span>Viewer · Read the project</span></p>
              <p className="flex items-center gap-3 p-4"><FilePenLine aria-hidden="true" className="size-5 shrink-0" /> <span>Editor · Add and edit notes</span></p>
            </div>
          </section>
        </div>
      </div>

      <section aria-labelledby="get-started" className="border-t border-border-subtle bg-surface-elevated">
        <div className={`${shell} grid justify-items-center gap-4 py-10 text-center sm:py-16`}>
          <FolderPlus aria-hidden="true" className="size-8" strokeWidth={1.5} />
          <h2 id="get-started" className="text-balance text-3xl font-semibold tracking-tight sm:text-5xl">Start with a verse.</h2>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Suspense fallback={<Skeleton className="h-11 w-36" />}><ProjectAction /></Suspense>
            <Link href="/pricing" className={accountSecondaryButtonClass}>Compare plans <ArrowRight aria-hidden="true" className="size-4" /></Link>
          </div>
          {!supabaseEnv().configured && <NotConfigured />}
        </div>
      </section>
    </main>
  );
}

async function ProjectAction() {
  const [{ user }, resume] = await Promise.all([currentUser(), currentProjectResume()]);
  const Icon = resume ? FilePenLine : FolderPlus;
  const label = resume ? (resume.project.role === "viewer" ? "Open project" : "Start writing") : "Start a project";
  const href = resume?.href ?? (user ? "/projects/new" : "/register?next=%2Fprojects%2Fnew");
  return <Link href={href} prefetch={false} className={accountButtonClass}>
    <Icon aria-hidden="true" className="size-4" /> {label}
  </Link>;
}
