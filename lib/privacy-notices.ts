import type { LegalDocument, LegalSection } from "./legal";

/** Privacy Policy versions after the bundled one. Each is pinned by checksum: change the words only by adding a new version. */
export type ApprovedPublication = { version: string; publishedAt: string; title: string; sha256: string };
export const messagesPublication: ApprovedPublication = { version: "2026-12-24.1", publishedAt: "2026-12-24T18:00:00.000Z", title: "Privacy Policy", sha256: "b6b643e4ecb839fa95ac8c10afa0bacfc67fc957d3967e95ea9e1b2f802fb6eb" };

/** 2026-12-20.1: the bundled policy with the approved analytics wording. */
export function analyticsNotice(legacy: LegalDocument, manifest: ApprovedPublication, text: string): LegalDocument | null {
  const heading = "Cookies and analytics";
  if (legacy.sections.filter(item => item.heading === heading).length !== 1) return null;
  return {
    ...legacy, version: manifest.version, publishedAt: manifest.publishedAt, title: manifest.title,
    sections: legacy.sections.map(item => item.heading === heading ? { ...item, paragraphs: ["A Supabase cookie is necessary to keep you signed in.", text] } : item),
  };
}

const messageSections: LegalSection[] = [
  {
    heading: "Following, blocking, and private messages",
    paragraphs: [
      "If you follow or block someone, we store that choice so the site can act on it. We do not tell a person that you blocked them.",
      "Private messages are off until you choose who may write to you. We store your messages, message requests, and settings so that you and the other person can read the conversation. Messages are not end-to-end encrypted. They are not used for search, analytics, or advertising.",
      "If someone reports a message you sent, we keep a copy of that one message, the reason, the time, and which accounts sent and reported it. DrashX administrators can read the report to decide what to do. The report does not give them the rest of the conversation.",
      "Conversations are kept until one of the two accounts is deleted, which removes the conversation for both people. A report is kept until the account that sent the message or the account that reported it is deleted.",
    ],
  },
  {
    heading: "Importing your own work",
    paragraphs: [
      "When importing is available, you can copy commentary, translation edits, and articles you wrote into a new project. If you leave a project or are removed from it, we may save a copy of the work you wrote there so you can still import it. Only you can use that copy in DrashX, and you can delete it on the import page. It is deleted with your account. If the project itself is deleted, we do not make a copy.",
    ],
  },
];
const messageBullet = "People you follow or block, and private messages and message reports if you use them.";

/** 2026-12-24.1: adds messages, reports, and importing your own work. */
export function messagesNotice(previous: LegalDocument): LegalDocument | null {
  const only = (heading: string) => previous.sections.filter(item => item.heading === heading).length === 1;
  if (!only("What we collect") || !only("Why we collect it")) return null;
  return {
    ...previous, version: messagesPublication.version, publishedAt: messagesPublication.publishedAt, title: messagesPublication.title,
    sections: previous.sections.flatMap(item => item.heading === "What we collect" ? [{ ...item, bullets: [...item.bullets ?? [], messageBullet] }]
      : item.heading === "Why we collect it" ? [...messageSections, { ...item, paragraphs: [...item.paragraphs, "We use message reports to respond to spam, harassment, and threats."] }] : [item]),
  };
}
