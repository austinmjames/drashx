import { PUBLIC_SUPPORT_EMAIL as contact, PUBLIC_SUPPORT_MAILTO } from "./public-support";
/**
 * DRAFT legal copy for a lawyer to review before paid tiers launch.
 * This is not legal advice. The draft marker stays in this comment and is
 * not rendered on the page.
 *
 * Attributions track docs/ATTRIBUTION.md and data/texts/NOTICE.md.
 * Current required versions are seeded in
 * supabase/migrations/20261214200000_legal_document_details.sql
 * and must match documentBody().
 */

export const LEGAL_VERSION = "2026-12-14.2";
export const TERMS_VERSION = "2026-12-21.1";
export const PRIVACY_VERSION = "2026-12-15.1";
const PRIVACY_PUBLISHED_AT = "2026-12-15T15:37:00.000Z";
export const LEGAL_PUBLISHED_AT = "2026-12-14T18:00:00.000Z";
const TERMS_PUBLISHED_AT = "2026-12-21T16:00:00.000Z";
const ATTRIBUTIONS_VERSION = "2026-12-14";
const ATTRIBUTIONS_PUBLISHED_AT = "2026-12-14T00:00:00.000Z";

/** Visible checkbox sentence. The words Terms and Privacy Policy are links. */
export const LEGAL_CHECKBOX_TEXT = "I agree to the Terms and Privacy Policy";

export type LegalSlug = "terms" | "privacy" | "acceptable-use" | "attributions";

export type LegalSection = {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
};

export type LegalDocument = {
  slug: LegalSlug;
  title: string;
  version: string;
  publishedAt: string;
  requiresAcceptance: boolean;
  sections: LegalSection[];
};

export type AcceptanceRecord = {
  slug: string;
  version: string;
};


export const LEGAL_DOCUMENTS: LegalDocument[] = [
  {
    slug: "terms",
    title: "Terms of Service",
    version: TERMS_VERSION,
    publishedAt: TERMS_PUBLISHED_AT,
    requiresAcceptance: true,
    sections: [
      {
        heading: "Who runs this site",
        paragraphs: [
          "DrashX is a small collaborative Bible commentary site at https://www.drashx.com. DrashX operates the site.",
        ],
      },
      {
        heading: "The agreement",
        paragraphs: [
          "These terms are the rules for using DrashX. Creating an account means you agree to these terms, the Privacy Policy at https://www.drashx.com/legal/privacy, and the Acceptable Use policy at https://www.drashx.com/legal/acceptable-use. If you do not agree, do not create an account.",
          "Each document has a version. We record the version you accepted and the time you accepted it.",
        ],
      },
      {
        heading: "Age",
        paragraphs: [
          "You must be at least 13 years old. If you live in the European Union, you must be at least 16. DrashX is not directed at children under those ages.",
        ],
      },
      {
        heading: "Your content",
        paragraphs: [
          "You own the commentary, notes, and translation edits you write. DrashX does not take ownership of them.",
          "You give DrashX a license to host that content, to store it, and to display it to you and to the collaborators on the same project. The license is also so we can run the project, including a print export the project produces, and so we can show a commentary note or introduction on a public page after the project owner publishes that item. It is not a license to sell your commentary. Unpublished project writing stays limited to the project.",
          "You can delete your own notes. When a note is deleted from the site, this license ends for that note, except for a copy a collaborator has already printed. The owner can unpublish a public commentary page. Unpublishing removes the DrashX page, but we cannot recall copies other people have made.",
        ],
      },
      {
        heading: "Collaborators and invites",
        paragraphs: [
          "A project has an owner. The owner invites a person by email and grants View or Edit. An invite cannot make another person an owner. View can read the project. Edit can change the translation, the commentary, and the order of notes, where those tools exist.",
          "Accepting an invite adds you to that project with the role the owner chose. The owner controls who has access and can remove a member. A project keeps at least one owner.",
          "People on the project can read the content the owner shared with them. Do not invite someone unless you are willing for them to read the project. An invite is accepted only after that person has accepted the current terms and privacy policy.",
        ],
      },
      {
        heading: "Print export",
        paragraphs: [
          "A Kindle Direct Publishing (KDP) export, or any other print file the project makes, is your own publication. DrashX is not the publisher. DrashX does not submit the book to Amazon, does not set the price, and does not claim copyright in the book.",
          "You are responsible for the book you publish. That includes your commentary and your use of the biblical texts under their licenses. The licenses are on https://www.drashx.com/legal/attributions.",
        ],
      },
      {
        heading: "Scripture, translations, and lexicon data",
        paragraphs: [
          "The Hebrew and Greek texts, the English translations, and the lexicon glosses come from the sources named on the attributions page. Some are in the public domain. Some are used under a Creative Commons license.",
          "DrashX does not warrant that a translation, a lexicon entry, or the original text is complete or free of errors. There is no warranty on the translations or the lexicon data. Check a passage yourself before you publish it.",
        ],
      },
      {
        heading: "Acceptable use",
        paragraphs: [
          "You also agree to the Acceptable Use policy. Commentary on the site is user content. You are responsible for what you write.",
        ],
      },
      {
        heading: "Deleting your account and a copy of your data",
        paragraphs: [
          `You can ask us to delete your account and to send you a copy of the personal data and commentary we hold for you. Email ${contact}. We will delete the login and the profile. We will delete or detach the commentary tied to your account, and we will tell the project owner that those notes were removed. We may keep a record the law requires us to keep, such as a note of the deletion request.`,
        ],
      },
      {
        heading: "Copyright complaints",
        paragraphs: [
          `If you believe something on DrashX infringes a copyright you hold, email ${contact}. Include the link to the page, what the work is, and a way to reach you. This is the contact for a DMCA notice.`,
        ],
      },
      {
        heading: "No warranty",
        paragraphs: [
          "The site is provided as-is. We do not promise that it will always be available, or that an export will meet a printer's rules. To the extent the law allows, we are not liable for loss from your use of the site or from a book you publish from it.",
        ],
      },
      {
        heading: "Changes",
        paragraphs: [
          "If a document's version changes, we ask you to accept the new version the next time you sign in. Until you do, the site will not accept a project invite for you.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          `Questions about these terms: email ${contact}. These terms are governed by the law of the State of Texas, United States. Disputes are heard in the courts located in Texas.`,
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    version: PRIVACY_VERSION,
    publishedAt: PRIVACY_PUBLISHED_AT,
    requiresAcceptance: true,
    sections: [
      {
        heading: "Who we are",
        paragraphs: [
          "This policy says what DrashX collects. The site is https://www.drashx.com. DrashX operates it.",
        ],
      },
      {
        heading: "What we collect",
        paragraphs: [
          "We collect information to operate your account and projects, provide optional public profiles, and record what you accepted.",
        ],
        bullets: [
          "Your sign-in email and a protected password hash held by Supabase Auth. These aren’t part of your public profile. Do not send us your password by email.",
          "Your name, if you choose to give it.",
          "Optional profile details you choose to enter, such as a public name, profile image, bio, status, language, websites, interests, religion, denomination, and selected project titles.",
          "The legal documents you accept, the version, and the time.",
          "Project membership, the email addresses you invite, commentary, and translation edits saved in a project.",
          "Ordinary host logs, such as a request time and an IP address, that Vercel keeps to run and protect the site.",
        ],
      },
      {
        heading: "Public profiles and optional beliefs",
        paragraphs: [
          "Your profile is private until you choose to publish it. Anyone with a published profile link can see its public details. Your sign-in email and private account name are not included; choose a separate public display name.",
          "Religion and denomination are optional and can be sensitive personal data. We show either only if you publish your profile and explicitly turn on its own visibility setting. We do not copy religion you previously supplied for your private account, use these beliefs for advertising, or sell them.",
          "Only project titles you select and choose to display appear; the profile does not grant access to project contents, member lists, or private project links.",
          "You can turn off fields or unpublish at any time in Profile. That removes them from the public DrashX page, but we cannot recall copies other people have made.",
        ],
      },
      {
        heading: "Why we collect it",
        paragraphs: [
          "We use this information to create your account, keep you signed in, show projects to their members, record your acceptances, and display the public profile details you choose to publish.",
        ],
      },
      {
        heading: "Who processes it",
        paragraphs: [
          "Supabase processes sign-in and stores the database. Vercel hosts the application. They process the data so the site can run. We do not sell personal data. We do not share it with a data broker.",
          "Members of a project can see that project's content and membership. That is what an invite is for.",
        ],
      },
      {
        heading: "Cookies and analytics",
        paragraphs: [
          "A Supabase cookie is necessary to keep you signed in. We do not set analytics cookies unless you consent.",
          "This version of the site does not load Google Analytics or any other analytics. If analytics are added later, they stay off until you agree, and this policy's version will change to name the tool.",
        ],
      },
      {
        heading: "Invites",
        paragraphs: [
          "When you invite someone, we store that email address and the role until they accept or the invite expires. They can accept the invite only after they have accepted the current terms and privacy policy.",
        ],
      },
      {
        heading: "Deletion and a copy of your data",
        paragraphs: [
          `To delete your account, or to ask for a copy of your data, email ${contact}. Name the email address on the account. We will delete the login, the profile (including drafts, uploaded profile image, and optional religion or denomination), and the acceptance records, except for a note the law requires us to keep.`,
          "Commentary you wrote is deleted or detached from shared projects, and the project owner is told the notes were removed.",
        ],
      },
      {
        heading: "Children",
        paragraphs: [
          `The site is not for children under 13, or under 16 in the European Union. If you believe a child has given us personal data, write to ${contact} and we will delete it.`,
        ],
      },
      {
        heading: "Changes",
        paragraphs: [
          "If this policy's version changes, we ask you to accept the new version the next time you sign in.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [
          `Privacy questions, deletion requests, and copy requests: email ${contact}.`,
        ],
      },
    ],
  },
  {
    slug: "acceptable-use",
    title: "Acceptable Use",
    version: LEGAL_VERSION,
    publishedAt: LEGAL_PUBLISHED_AT,
    requiresAcceptance: true,
    sections: [
      {
        heading: "Your commentary is your content",
        paragraphs: [
          "Notes, comments, and translation edits you submit are user content. You are responsible for them. DrashX does not adopt them as its own statements.",
        ],
      },
      {
        heading: "Invites",
        paragraphs: [
          "Invite only people you mean to share the project with. Do not pass a private project's text to someone who was not given access. Do not try to open a project, an invite link, or an account that is not yours.",
        ],
      },
      {
        heading: "What is not allowed",
        paragraphs: [
          "Do not use DrashX to break the law. Do not upload material you do not have the right to use. Do not harass, threaten, or publish another person's private contact details. Do not attempt to disrupt the service, probe it without permission, or take data from an account or project you were not invited to.",
          "The biblical text and the lexicon data stay under the licenses on the attributions page. Do not strip those credits from a book you export.",
        ],
      },
      {
        heading: "What we may do",
        paragraphs: [
          "We may remove content or close an account that breaks this policy. A project owner controls access to that project and can remove a member. Removing a member does not give DrashX ownership of that member's commentary.",
        ],
      },
      {
        heading: "Contact",
        paragraphs: [`Report a problem to ${contact}.`],
      },
    ],
  },
  {
    slug: "attributions",
    title: "Attributions",
    version: ATTRIBUTIONS_VERSION,
    publishedAt: ATTRIBUTIONS_PUBLISHED_AT,
    requiresAcceptance: false,
    sections: [
      {
        heading: "Reading text",
        paragraphs: [
          "Hebrew. The Hebrew text is the Open Scriptures Hebrew Bible, used under CC BY 4.0. Original work of the Open Scriptures Hebrew Bible is available at https://github.com/openscriptures/morphhb. The underlying Westminster Leningrad Codex is in the public domain. The reading text uses qere where the source marks a ketiv/qere pair, and it joins prefixed morphemes.",
          "English of the Hebrew Bible. The Holy Scriptures: A New Translation (JPS 1917) is in the public domain. It was retrieved from Sefaria at https://www.sefaria.org.",
          "Greek. The Greek text is the SBL Greek New Testament, copyright 2010 Society of Biblical Literature and Logos Bible Software, used under CC BY 4.0. The source is https://github.com/LogosBible/SBLGNT.",
          "English of the New Testament. The World English Bible is in the public domain. The JSON text is from https://github.com/TehShrike/world-english-bible.",
        ],
      },
      {
        heading: "Word study",
        paragraphs: [
          "Hebrew morphology. The Open Scriptures Hebrew Bible morphology supplies the Hebrew morph codes, prefixes, suffixes, and Strong's numbers. It is CC BY 4.0, the same release as the reading text.",
          "Strong's Hebrew. The dictionary of James Strong (1894) is in the public domain. The transcription is lexicon.xml from the Open Scriptures Hebrew Lexicon, CC BY 4.0. Credit the Open Scriptures Hebrew Bible project. The popover uses this transcription for the lemma, the gloss, and the root when the entry names one.",
          "Brown-Driver-Briggs is in the public domain. The popover does not copy the full Brown-Driver-Briggs article. It uses Strong's Hebrew for the short gloss because that transcription is paired with the Strong's number on the word.",
          "Greek morphology. MorphGNT supplies the part of speech, the parsing code, and the lemma for the SBL Greek New Testament. Morphological parsing and lemmatization are CC BY-SA 3.0. Tauber, J. K., ed. (2017) MorphGNT: SBLGNT Edition, version 6.12, https://github.com/morphgnt/sblgnt, DOI: https://doi.org/10.5281/zenodo.376200. The SBLGNT wording itself stays under CC BY 4.0. The share-alike terms stay on the morphological data. The application code and the SBLGNT text are separate.",
          "Dodson. Greek glosses and Strong's numbers, matched from the MorphGNT lemma, are from the lexicon John Jeffrey Dodson released into the public domain in 2010. The XML used here is the biblicalhumanities conversion, dedicated CC0 1.0, at https://github.com/biblicalhumanities/Dodson-Greek-Lexicon. Where a lemma matches more than one Dodson entry, the gloss is left empty.",
        ],
      },
    ],
  },
];

const SLUG_ORDER: LegalSlug[] = ["terms", "privacy", "acceptable-use", "attributions"];

export function documentBySlug(slug: string) {
  return LEGAL_DOCUMENTS.find((doc) => doc.slug === slug) ?? null;
}

export function requiredDocuments(documents: LegalDocument[] = LEGAL_DOCUMENTS) {
  const current = new Map<string, LegalDocument>();
  for (const doc of documents) {
    if (!doc.requiresAcceptance) continue;
    const existing = current.get(doc.slug);
    if (
      !existing ||
      doc.publishedAt > existing.publishedAt ||
      (doc.publishedAt === existing.publishedAt && doc.version > existing.version)
    ) {
      current.set(doc.slug, doc);
    }
  }
  return [...current.values()].sort(
    (a, b) => SLUG_ORDER.indexOf(a.slug) - SLUG_ORDER.indexOf(b.slug),
  );
}

/** Documents whose current version is missing from the person's acceptance rows. */
export function pendingAcceptances(
  accepted: AcceptanceRecord[],
  documents: LegalDocument[] = LEGAL_DOCUMENTS,
) {
  return requiredDocuments(documents).filter(
    (doc) => !accepted.some((row) => row.slug === doc.slug && row.version === doc.version),
  );
}

/**
 * Project invites, including an invite from someone outside the account,
 * wait until the current required documents are accepted.
 */
export function invitesAllowed(
  accepted: AcceptanceRecord[],
  documents: LegalDocument[] = LEGAL_DOCUMENTS,
) {
  return pendingAcceptances(accepted, documents).length === 0;
}

export function agreedToLegal(formData: FormData) {
  return formData.get("agree") === "yes";
}

/** Binds the checkbox submission to the exact versions on the rendered form. */
export function legalAgreementRevision(documents: LegalDocument[] = LEGAL_DOCUMENTS) {
  return requiredDocuments(documents).map(({ slug, version }) => `${slug}:${version}`).join("|");
}

export function legalAgreementIsCurrent(formData: FormData, documents: LegalDocument[] = LEGAL_DOCUMENTS) {
  const revisions = formData.getAll("legal_revision");
  return revisions.length === 1 && revisions[0] === legalAgreementRevision(documents);
}

export function legalAcceptanceMetadata(acceptedAt = new Date().toISOString(), documents = LEGAL_DOCUMENTS) {
  return requiredDocuments(documents).map((doc) => ({
    slug: doc.slug,
    version: doc.version,
    accepted_at: acceptedAt,
  }));
}

/** Rows to store after email confirmation, or null when the metadata is stale. */
export function acceptanceRecordsFromMetadata(meta: unknown): AcceptanceRecord[] | null {
  const record =
    meta && typeof meta === "object" ? (meta as Record<string, unknown>) : null;
  const raw = Array.isArray(meta) ? meta : record?.legal_acceptance;
  if (!Array.isArray(raw)) return null;
  const parsed: AcceptanceRecord[] = [];
  for (const item of raw) {
    if (!item || typeof item !== "object") return null;
    const slug = (item as { slug?: unknown }).slug;
    const version = (item as { version?: unknown }).version;
    if (typeof slug !== "string" || typeof version !== "string") return null;
    parsed.push({ slug, version });
  }
  if (!invitesAllowed(parsed)) return null;
  return parsed;
}

export function pathAfterAcceptance(next: string | null | undefined) {
  let path = safeLegalNext(next);
  for (let depth = 0; depth < 3; depth += 1) {
    if (!path.startsWith("/legal/accept")) return path;
    const query = path.split("?")[1] ?? "";
    const inner = new URLSearchParams(query).get("next");
    if (!inner) return "/projects";
    path = safeLegalNext(inner);
  }
  return path.startsWith("/legal/accept") ? "/projects" : path;
}

function safeLegalNext(value: string | null | undefined) {
  if (!value || !value.startsWith("/") || value.startsWith("//")) return "/projects";
  return value;
}

export type LegalToken = { kind: "text"; text: string } | { kind: "link"; href: string; text: string };

const LEGAL_TOKEN = /(https?:\/\/[^\s)]+|\bsupport@drashx\.com\b)/g;
const TRAILING_PUNCTUATION = /[.,;:]+$/;

/** Splits a paragraph into text and links. Sentence punctuation stays outside the href. */
export function tokenizeLegalText(text: string): LegalToken[] {
  const tokens: LegalToken[] = [];
  for (const part of text.split(LEGAL_TOKEN)) {
    if (!part) continue;
    if (part === contact) {
      tokens.push({ kind: "link", href: PUBLIC_SUPPORT_MAILTO, text: contact });
      continue;
    }
    if (part.startsWith("http://") || part.startsWith("https://")) {
      const trailing = part.match(TRAILING_PUNCTUATION)?.[0] ?? "";
      const href = part.slice(0, part.length - trailing.length);
      const internal = href.match(/^https:\/\/www\.drashx\.com(\/[^?#]*)?$/);
      tokens.push({
        kind: "link",
        href: internal ? internal[1] || "/" : href,
        text: href,
      });
      if (trailing) tokens.push({ kind: "text", text: trailing });
      continue;
    }
    tokens.push({ kind: "text", text: part });
  }
  return tokens;
}

export function documentBody(doc: LegalDocument) {
  const lines = [doc.title];
  for (const section of doc.sections) {
    lines.push("", section.heading);
    for (const paragraph of section.paragraphs) lines.push("", paragraph);
    for (const bullet of section.bullets ?? []) lines.push("", `- ${bullet}`);
  }
  return lines.join("\n");
}

export function acceptanceSeedTag(slug: LegalSlug) {
  return `legal_${slug.replaceAll("-", "_")}`;
}
