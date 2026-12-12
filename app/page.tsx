import Link from "next/link";
import { Suspense } from "react";
import { NotConfigured } from "./components/not-configured";
import { supabaseEnv } from "@/lib/supabase/env";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-8 px-6 py-16">
      <header className="flex flex-col gap-3">
        <h1 className="text-3xl font-semibold tracking-tight">Commentary, verse by verse.</h1>
      </header>
      <Suspense fallback={null}>
        <ConfiguredNote />
      </Suspense>
      <p className="text-lg leading-8 text-zinc-700 dark:text-zinc-300">
        A workspace for writing Bible commentary together. Each verse keeps its Hebrew or Greek,
        an English translation the project can edit, and as many notes as the passage needs. A
        finished book exports as a 7 × 10 inch KDP hardcover.
      </p>
      <section className="flex flex-col gap-4 border-t border-zinc-200 pt-6 dark:border-zinc-800">
        <p
          dir="rtl"
          lang="he"
          className="text-xl leading-9"
          style={{ fontFamily: "Palatino, 'Times New Roman', serif" }}
        >
          בְּרֵאשִׁית בָּרָא אֱלֹהִים
        </p>
        <p className="text-sm leading-6 text-zinc-500">
          In the beginning God created the heaven and the earth.
        </p>
        <p
          lang="grc"
          className="text-lg leading-8"
          style={{ fontFamily: "Palatino, 'Times New Roman', serif" }}
        >
          Βίβλος γενέσεως Ἰησοῦ χριστοῦ υἱοῦ Δαυὶδ υἱοῦ Ἀβραάμ.
        </p>
        <p className="text-sm leading-6 text-zinc-500">
          The book of the genealogy of Jesus Christ, the son of David, the son of Abraham.
        </p>
      </section>
      <p className="text-sm leading-6">
        <Link href="/projects" className="underline">
          Open your projects
        </Link>
      </p>
    </main>
  );
}

async function ConfiguredNote() {
  if (supabaseEnv().configured) return null;
  return <NotConfigured />;
}
