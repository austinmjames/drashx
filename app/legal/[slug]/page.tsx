import { DXT_EXACT_REVIEWED_BOOKS } from "@/data/dxt-exact-reviewed-books";
import { pageFrame } from "@/app/components/page-frame";
import { publicMetadata, unavailablePublicMetadata } from "@/lib/public-page-metadata";
import { StatusNotice } from "@/app/components/status-notice";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LegalDocumentSections } from "@/app/components/legal-document-sections";
import { InformationPageHeading, informationLinkClass } from "@/app/components/information-page-heading";
import { hadeethEncAvailable } from "@/lib/hadeethenc-catalog";
import { LEGAL_DOCUMENTS, documentBySlug } from "@/lib/legal";
import { currentPrivacyPublication, preparedPrivacyCutover } from "@/lib/privacy-publication";
import { createClient } from "@/lib/supabase/server";
import { Suspense } from "react";

export function generateStaticParams() {
  return LEGAL_DOCUMENTS.map((doc) => ({ slug: doc.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const doc = documentBySlug(slug);
  if (!doc) return unavailablePublicMetadata("Legal · DrashX");
  return publicMetadata(`${doc.title} · DrashX`, `Read DrashX’s ${doc.title.toLowerCase()}.`, `/legal/${doc.slug}`);
}

export default async function LegalDocumentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const doc = documentBySlug(slug);
  if (!doc) notFound();
  if (doc.slug === "privacy" && preparedPrivacyCutover) {
    return <Suspense fallback={null}><VerifiedPrivacyNotice /></Suspense>;
  }
  return <LegalPage document={doc} />;
}

async function VerifiedPrivacyNotice() {
  const doc = await currentPrivacyPublication(await createClient());
  if (!doc) return <main className={pageFrame()}><StatusNotice tone="error" retry>The current privacy notice is temporarily unavailable.</StatusNotice></main>;
  return <LegalPage document={doc} />;
}

function LegalPage({ document: doc }: { document: NonNullable<ReturnType<typeof documentBySlug>> }) {

  return (
    <main className={pageFrame()}>
      <InformationPageHeading title={doc.title}>
        <p className="text-sm text-fg-secondary-elevated">Version {doc.version}</p>
      </InformationPageHeading>
      <nav aria-label="Other legal documents" className="flex flex-wrap gap-x-3 gap-y-0 border-b border-border-subtle pb-1">
        {LEGAL_DOCUMENTS.filter((item) => item.slug !== doc.slug).map((item) => (
          <Link key={item.slug} href={`/legal/${item.slug}`} className={informationLinkClass}>
            {item.title}<ChevronRight aria-hidden="true" className="size-4 shrink-0 rtl:rotate-180" />
          </Link>
        ))}
      </nav>
      <LegalDocumentSections document={doc} />
      {doc.slug==="attributions"&&<section className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-2 rounded-2xl bg-md-surface-container p-4 text-sm leading-6 [overflow-wrap:anywhere]" aria-label="More text and research credits">
        <h2 className="text-base font-semibold">Quran</h2>
        <p>Arabic: <a className="text-md-primary underline" href="https://github.com/telota/corpus-coranicum-tei" target="_blank" rel="noreferrer">Corpus Coranicum Project</a>, Cairo 1924 edition (Ḥafṣ ʿan ʿĀṣim), ed. Michael Marx, © Berlin-Brandenburg Academy of Sciences and Humanities 2024, <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a>. The words are unchanged, with spaces added between them. The Arabic text stays under that license.</p>
        <p>English and surah titles: translation by Talal Itani, <a className="text-md-primary underline" href="https://clearquran.com/download/" target="_blank" rel="noreferrer">ClearQuran.com</a>, Allah Edition, October 9, 2026, <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by-nd/4.0/" target="_blank" rel="noreferrer">CC BY-ND 4.0</a>. Shown unchanged.</p>
        <h2 className="text-base font-semibold">Book of Mormon</h2>
        <p>The <a className="text-md-primary underline" href="https://www.josephsmithpapers.org/paper-summary/book-of-mormon-1830/254" target="_blank" rel="noreferrer">1830 Palmyra edition</a> and the <a className="text-md-primary underline" href="https://archive.org/details/bookofmormonacco00bookuoft" target="_blank" rel="noreferrer">1920 Salt Lake City edition</a> are in the public domain in the United States. Digitized by <a className="text-md-primary underline" href="https://github.com/BYU-ODH/OpenScripture/tree/5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d" target="_blank" rel="noreferrer">BYU OpenScripture</a>, WordCruncher and BYU Office of Digital Humanities, <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Modern verse numbers are used, without the 1981 and 2013 headings and footnotes.</p>
        {hadeethEncAvailable()&&<><h2 className="text-base font-semibold">Hadith</h2>
        <p>Arabic (v1.8.0) and English (v1.25.0) from <a className="text-md-primary underline" href="https://hadeethenc.com/en/home" target="_blank" rel="noreferrer">HadeethEnc.com</a>, used under the publisher’s <a className="text-md-primary underline" href="https://hadeethenc.com/en/api-docs" target="_blank" rel="noreferrer">terms</a>. A selected collection, shown unchanged.</p></>}
        {process.env.DRASHX_SCRIPTURE_EDITIONS_ENABLED==="1"&&<>
          <h2 className="text-base font-semibold">DrashX Translation (DXT 2026)</h2>
          <p>DXT is a new English adaptation supplied by DrashX and dedicated to the public domain by its rights holder. The currently released editions use the public-domain JPS 1917 Hebrew Bible, World English Bible New Testament and Marmaduke Pickthall’s <cite>The Meaning of the Glorious Koran</cite> (A. A. Knopf, 1930). Original-language source licenses and traditional numbering remain distinct, and edition notes and textual variants are retained. The separately licensed ClearQuran translation is unchanged.</p>
          {DXT_EXACT_REVIEWED_BOOKS.map(work=><div key={work.id}><h3 className="font-medium">{work.title}</h3><p>{work.original.attribution} <a className="text-md-primary underline" href={work.original.sourceUrl} target="_blank" rel="noreferrer">Original source</a>{work.original.license==="cc-by-sa-4.0"&&<> · <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer">CC BY-SA 4.0</a></>} The DXT English rendering is separately released into the public domain.</p></div>)}
        </>}
        <h2 className="text-base font-semibold">People and places research</h2>
        <p>Adapted from <a className="text-md-primary underline" href="https://github.com/STEPBible/STEPBible-Data/tree/5de0a47f35f0fc13dfe1430d104e5db8a4285f9c" target="_blank" rel="noreferrer">STEPBible TIPNR</a>, created by STEPBible.org based on work at Tyndale House Cambridge, and <a className="text-md-primary underline" href="https://github.com/openbibleinfo/Bible-Geocoding-Data/tree/7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f" target="_blank" rel="noreferrer">OpenBible.info Bible Geocoding Data</a>, both <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>. Eligible modern point coordinates derive from <a className="text-md-primary underline" href="https://www.wikidata.org/wiki/Wikidata:Licensing" target="_blank" rel="noreferrer">Wikidata structured data</a> (CC0). The adapted data excludes raw source prose, third-party maps and images, and unresolved verse mappings.</p>
        <Link href="/research/people-places" className={informationLinkClass}>Browse the research catalog</Link>
        <h2 className="text-base font-semibold">Related passages and topics</h2>
        <p>Cross-references and topic votes are adapted from <a className="text-md-primary underline" href="https://www.openbible.info/labs/cross-references/" target="_blank" rel="noreferrer">OpenBible.info</a>, <a className="text-md-primary underline" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY</a>, as downloaded December 24, 2026. DrashX kept the higher-voted entries and converted verse numbers. Tanakh quotations come from the notes of the <a className="text-md-primary underline" href="https://ebible.org/web/" target="_blank" rel="noreferrer">World English Bible</a> (public domain). Gospel parallels follow A. T. Robertson’s A Harmony of the Gospels, 1922 (public domain in the United States), from <a className="text-md-primary underline" href="https://www.gutenberg.org/ebooks/36264" target="_blank" rel="noreferrer">Project Gutenberg</a>.</p>
        <Link href="/research/passages" className={informationLinkClass}>Find related passages</Link>
        <h2 className="text-base font-semibold">Bibles in other languages</h2>
        <p>Arabic (Van Dyck), French (Louis Segond 1910), German (Lutherbibel 1912) and Spanish (Reina-Valera 1909) come from <a className="text-md-primary underline" href="https://ebible.org/" target="_blank" rel="noreferrer">eBible.org</a>, which marks each as public domain. Notes and headings are removed. A verse whose numbering is uncertain is left out.</p>
        <h2 className="text-base font-semibold">Maps and timelines</h2>
        <p>Modern land outlines, inland waters, physical names and generalized regional shaded relief: <a className="text-md-primary underline" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noreferrer">Natural Earth</a> (public domain). Hills, lakes and rivers around Israel and Jordan are drawn by DrashX from <a className="text-md-primary underline" href="https://doi.org/10.5066/F7PR7TFT" target="_blank" rel="noreferrer">SRTM</a> heights measured by NASA in 2000, with GMTED2010 where needed. Both are public domain, courtesy of the U.S. Geological Survey, received through the <a className="text-md-primary underline" href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a> open data set. Historical timeline entries use independently authored summaries of factual dates, linked to museum sources; no museum images or article text are reproduced. A supplemental Old City of Jerusalem coordinate uses a separate verified Wikidata CC0 record.</p>
        <div className="flex flex-wrap gap-3"><Link href="/research/maps" className={informationLinkClass}>Explore maps</Link><Link href="/research/timeline" className={informationLinkClass}>Explore timeline</Link></div>
      </section>}
    </main>
  );
}
