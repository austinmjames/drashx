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

export const analyticsTagPublication: ApprovedPublication = { version: "2026-12-26.1", publishedAt: "2026-12-26T15:00:00.000Z", title: "Privacy Policy", sha256: "9ed31cf7da7f351961928b5672d8cc33068e1062db22bac3281654163a450e9a" };
export const analyticsTagText = [
  "A Supabase cookie is necessary to keep you signed in.",
  "Analytics is optional and off until you choose. Nothing is sent to Google before that. If your browser sends a Global Privacy Control signal, analytics stays off.",
  "If you choose Basic only, we use Google Analytics to learn how many people visit, where they are, and how the site is used. Google’s tag runs in your browser and sets analytics cookies that last up to 13 months, so we can tell new visitors from returning ones. Google receives your IP address, which it uses to estimate your city, region, and country, along with your device, browser, and language, how long you stay, and general actions such as creating a project or starting an export. We name the site or campaign that brought you here only if it is a well-known one. If you are signed in, we also send a code that stands for your account. It is not your name, email address, or account number.",
  "If you choose Allow all, we also use Google signals and Google advertising cookies. If you are signed in to Google and have turned on personalized ads there, Google may link your visits here with your Google account and add your age range, gender, and interests to our reports. We see these only as totals for groups of visitors. We keep ad personalization off, and we do not use analytics to choose or show ads.",
  "DrashX is a site for reading scripture, so we limit what Google learns. We send only the kind of page, such as Reader or Editor. We never send Google which book or passage you read, your searches, your religion, your projects, or anything you write. Nothing is sent from invitation, sign-in confirmation, password reset, message, or settings pages.",
  "We remember your choice in a cookie, and with your account if you are signed in. We keep a yes for 12 months and No thanks for 6 months. You can change it anytime under Analytics preferences in the footer or in Settings. Choosing No thanks stops analytics and removes its cookies from your browser. It does not delete what was already sent. You can also control Google’s use of your data at https://myadcenter.google.com, or block Google Analytics on every site with https://tools.google.com/dlpage/gaoptout.",
];
const googleProcessor = "Google processes the analytics described under Cookies and analytics, and may process it in the United States. How Google uses this data: https://policies.google.com/technologies/partner-sites";
const analyticsBullet = "If analytics is on, the visit details described under Cookies and analytics.";

/** 2026-12-26.1: Google's own tag, returning visitors, and age, gender and interest totals. */
export function analyticsTagNotice(previous: LegalDocument): LegalDocument | null {
  if (["What we collect", "Who processes it", "Cookies and analytics"].some(heading => previous.sections.filter(item => item.heading === heading).length !== 1)) return null;
  return {
    ...previous, version: analyticsTagPublication.version, publishedAt: analyticsTagPublication.publishedAt, title: analyticsTagPublication.title,
    sections: previous.sections.map(item => item.heading === "Cookies and analytics" ? { ...item, paragraphs: analyticsTagText }
      : item.heading === "What we collect" ? { ...item, bullets: [...item.bullets ?? [], analyticsBullet] }
      : item.heading === "Who processes it" ? { ...item, paragraphs: [...item.paragraphs, googleProcessor] } : item),
  };
}
export function analyticsTagVersionShown(notice: LegalDocument | null) {
  return notice !== null && notice.version >= analyticsTagPublication.version && analyticsTagText.every(text => notice.sections.some(section => section.paragraphs.includes(text)));
}
