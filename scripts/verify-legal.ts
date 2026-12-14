import { readFileSync } from "node:fs";
import {
  LEGAL_CHECKBOX_TEXT,
  LEGAL_DOCUMENTS,
  acceptanceRecordsFromMetadata,
  acceptanceSeedTag,
  agreedToLegal,
  documentBody,
  documentBySlug,
  invitesAllowed,
  legalAcceptanceMetadata,
  pathAfterAcceptance,
  pendingAcceptances,
  tokenizeLegalText,
  requiredDocuments,
} from "../lib/legal";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function seededBody(sql: string, tag: string) {
  const marker = `$${tag}$`;
  const start = sql.indexOf(marker);
  if (start < 0) throw new Error(`migration is missing ${marker}`);
  const end = sql.indexOf(marker, start + marker.length);
  if (end < 0) throw new Error(`migration left ${marker} unclosed`);
  return sql.slice(start + marker.length, end).replace(/^\n/, "").replace(/\n$/, "");
}

function main() {
  assert(
    LEGAL_CHECKBOX_TEXT === "I agree to the Terms and Privacy Policy",
    "sign-up checkbox sentence changed",
  );
  const agreement = readFileSync("app/components/legal-agreement.tsx", "utf8");
  assert(agreement.includes('href="/legal/terms"'), "agreement control does not link the Terms");
  assert(agreement.includes("Privacy Policy"), "agreement control does not link the Privacy Policy");
  assert(!agreement.includes("defaultChecked"), "agreement checkbox must start unticked");

  const required = requiredDocuments();
  assert(
    required.map((doc) => doc.slug).join(",") === "terms,privacy,acceptable-use",
    "required documents changed",
  );
  assert(
    pendingAcceptances([]).map((doc) => doc.slug).join(",") === "terms,privacy,acceptable-use",
    "a person with no acceptance should still owe every required document",
  );
  assert(!invitesAllowed([]), "invites must wait until the current documents are accepted");

  const current = required.map((doc) => ({ slug: doc.slug, version: doc.version }));
  assert(invitesAllowed(current), "current acceptance should allow invites");
  assert(
    !invitesAllowed(current.filter((row) => row.slug !== "acceptable-use")),
    "acceptable use is required before an invite can be accepted",
  );

  const stale = current.map((row) =>
    row.slug === "privacy" ? { ...row, version: "1999-01-01" } : row,
  );
  assert(!invitesAllowed(stale), "an old privacy version should block invites");

  const bumped = LEGAL_DOCUMENTS.map((doc) =>
    doc.slug === "privacy"
      ? { ...doc, version: "2026-12-15", publishedAt: "2026-12-15T00:00:00.000Z" }
      : doc,
  );
  const pending = pendingAcceptances(current, bumped);
  assert(pending.length === 1 && pending[0]?.slug === "privacy", "a version bump should ask again");
  assert(!invitesAllowed(current, bumped), "a version bump should block invites");

  const empty = new FormData();
  const accepted = new FormData();
  accepted.set("agree", "yes");
  const htmlDefault = new FormData();
  htmlDefault.set("agree", "on");
  assert(!agreedToLegal(empty), "a missing checkbox is not agreement");
  assert(agreedToLegal(accepted), "agree=yes is agreement");
  assert(!agreedToLegal(htmlDefault), "a bare on value is not the agreement token");

  const metadata = { legal_acceptance: legalAcceptanceMetadata("2026-12-14T12:00:00.000Z") };
  assert(
    acceptanceRecordsFromMetadata(metadata)?.length === 3,
    "signup metadata should cover the current documents",
  );
  assert(acceptanceRecordsFromMetadata({ legal_acceptance: stale }) === null, "stale metadata is not acceptance");
  assert(acceptanceRecordsFromMetadata({}) === null, "missing metadata is not acceptance");

  assert(pathAfterAcceptance("/invite/token") === "/invite/token", "invite return path was rewritten");
  assert(
    pathAfterAcceptance("/legal/accept?next=/invite/token") === "/invite/token",
    "acceptance screen should unwrap its own next path",
  );
  assert(pathAfterAcceptance("/legal/accept") === "/projects", "a bare acceptance next should leave the screen");
  assert(pathAfterAcceptance("//evil.example") === "/projects", "protocol-relative next was allowed");
  assert(pathAfterAcceptance("https://evil.example") === "/projects", "absolute next was allowed");

  const linked = tokenizeLegalText(
    "See https://www.sefaria.org. Policy https://www.drashx.com/legal/privacy, and https://github.com/morphgnt/sblgnt.",
  );
  const hrefs = linked.filter((token) => token.kind === "link").map((token) => token.href);
  assert(hrefs[0] === "https://www.sefaria.org", "a sentence period was left on the href");
  assert(hrefs[1] === "/legal/privacy", "an internal legal URL was not rewritten");
  assert(hrefs[2] === "https://github.com/morphgnt/sblgnt", "a sentence period was left on the source href");
  assert(
    linked.some((token) => token.kind === "text" && token.text === "."),
    "trailing punctuation was swallowed by the link",
  );
  const attribution = documentBySlug("attributions");
  if (!attribution) throw new Error("attributions document is missing");
  const attributionLinks = tokenizeLegalText(documentBody(attribution)).filter(
    (token) => token.kind === "link",
  );
  assert(
    attributionLinks.some(
      (token) => token.kind === "link" && token.href === "https://doi.org/10.5281/zenodo.376200",
    ),
    "the MorphGNT DOI lost an internal period",
  );
  assert(
    attributionLinks.every((token) => token.kind === "link" && !/[.,;:]$/.test(token.href)),
    "an attribution href still ends with punctuation",
  );

  const migration = readFileSync("supabase/migrations/20261214193000_legal_acceptance.sql", "utf8");
  const phrases: Record<string, string[]> = {
    terms: [
      "You own the commentary",
      "license to host",
      "invite",
      "at least 13",
      "at least 16",
      "your own publication",
      "Kindle Direct Publishing (KDP)",
      "no warranty on the translations or the lexicon data",
      "DMCA",
      "delete your account",
      "[Placeholder: contact email]",
      "[Placeholder: postal address]",
      "[Placeholder: governing law and courts]",
    ],
    privacy: [
      "Supabase Auth",
      "Religion is optional",
      "sensitive personal data",
      "default library",
      "Supabase processes",
      "Vercel hosts",
      "do not sell personal data",
      "unless you consent",
      "delete your account",
      "[Placeholder: contact email]",
      "[Placeholder: EU representative, if one is appointed]",
    ],
    "acceptable-use": ["user content", "Invite only people"],
    attributions: [
      "Open Scriptures Hebrew Bible",
      "CC BY 4.0",
      "public domain",
      "JPS 1917",
      "SBL Greek New Testament",
      "World English Bible",
      "MorphGNT",
      "CC BY-SA 3.0",
      "Dodson",
      "docs/ATTRIBUTION.md",
    ],
  };

  for (const doc of LEGAL_DOCUMENTS) {
    const body = documentBody(doc);
    assert(!body.includes("DRAFT"), `${doc.slug} renders the draft marker`);
    assert(!body.includes("not legal advice"), `${doc.slug} renders the lawyer note`);
    assert(!/\bLLC\b|\bInc\.?\b|\bEIN\b|Companies House/.test(body), `${doc.slug} invents a registration`);
    for (const phrase of phrases[doc.slug] ?? []) {
      assert(body.includes(phrase), `${doc.slug} is missing “${phrase}”`);
    }
    assert(migration.includes(`'${doc.slug}'`), `migration is missing ${doc.slug}`);
    assert(migration.includes(`'${doc.version}'`), `migration is missing version ${doc.version}`);
    assert(
      seededBody(migration, acceptanceSeedTag(doc.slug)) === body,
      `${doc.slug} seed does not match the page`,
    );
  }

  assert(migration.includes("legal acceptance required"), "invite gate exception is missing");
  assert(
    migration.includes("if not public.has_current_legal_acceptance(caller) then"),
    "invite functions do not check acceptance",
  );
}

main();
