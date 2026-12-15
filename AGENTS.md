<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

# AGENTS.md — DrashX UI/UX, Interaction & Frontend Engineering Contract

> **Scope:** Authoritative frontend, UI/UX, responsive layout (Phone, Tablet, PC), accessibility, and print-export specification for the public site. Work is tracked in the one-line milestone index at `docs/ROADMAP.md` (milestones `1`, `2`, `2b`, `2c`, `3`, `4`, `5`, `6`, `7`). Scope, acceptance, and schema for an `#ID` are in that milestone's file under `docs/specs/`. Older names (`R1`–`R6`, `Review`, `L0`–`L6`) remain the section names inside those specs.
> **Stack:** Next.js (App Router), Tailwind CSS v4, TypeScript, Supabase (Auth, Postgres, RLS, Realtime), and `next/og` (ships with Next.js). Planned, not installed: TipTap/ProseMirror, Lucide (`lucide-react`), `next-themes`, Playwright.
> **Site host:** `NEXT_PUBLIC_SITE_URL`, default `https://www.drashx.com`. No host redirect for now. Switching the canonical host to the apex (`https://drashx.com`) is deferred.

## Roadmap index, specs, and pull requests

`docs/ROADMAP.md` is only the slim one-line index, sorted by milestone (`1`, `2`, `2b`, `2c`, `3`, `4`, `5`, `6`, `7`), then priority (`p1`–`p5`), then `#ID`:

`[milestone][p1|p2|p3|p4|p5] [Backlog|Planned|In Progress|Done:YYYY-MM-DD] #ID (xCount): Title`

Items finished more than 14 days earlier move to the `SHIPPED:` block at the bottom and are not re-added. Do not scan GitHub issues, pull request threads, or other repo activity to decide status or priority. Track that only in this index.

Detailed Scope, Acceptance, and Schema live in one file per milestone:

- `docs/specs/m1-mvp.md`
- `docs/specs/m2-fast-follows.md`
- `docs/specs/m2b-marketing-seo.md`
- `docs/specs/m2c-public-launch.md`
- `docs/specs/m3-library-update.md`
- `docs/specs/m4-speed-performance.md`
- `docs/specs/m5-pro-features.md`
- `docs/specs/m6-texts-translations.md`
- `docs/specs/m7-mobile-offline.md`

When implementing an `#ID`, read only its matching `docs/specs/m<milestone>-*.md` file.

Keep `docs/CHANGELOG.md` current for GrokBot: capture shipped behavior, linked PRs, verification, and any handoff. Mark open work as open and reconcile matching roadmap/spec entries. Run a full QA and design review every 20 main merges in addition to per-release checks.

Pull request descriptions and comments stay under five concise bullet lines: the `#ID`, the files changed, and the test or build verification.

---

## 1. Hard Invariants (Non-Negotiable Rules)

Violating a product rule below fails review. Do not improvise around these. The no-hex rule is a ratchet: it blocks new violations and does not fail CI on code that already exists.

1. **Strict Monochrome UI:** The product interface stays monochrome, with zero decorative colors or brand red. A restrained blue tint may be used only to frame homepage marketing images. Semantic colors (`--status-confirm`, `--status-warning`, `--status-error`) are permitted **only** on `16px` (`1.5px` stroke) Lucide status icons. Never use colored background fills or colored text for toasts, banners, or status pills. Highlights and diffs are monochrome: specify them with weight, underline, or a tint from tokens, not a hue.
2. **No new raw colors in components (ratchet):** Do not add raw hex literals, `rgb()`/`hsl()`, Tailwind palette utilities (`bg-zinc-*`, `text-red-*`, `bg-green-*`), or component-local `dark:` color overrides in `app/` components. Consume semantic CSS variables / `@theme inline` utilities. This is a baseline, not a hard CI failure on existing code: a pull request may not add new violations. Exempt `next/og` image routes, print CSS, and `app/globals.css`.
3. **Brand mark (R2h):** The brand is the DX monogram only (`DxMonogram`). Do not add a wordmark, and do not render one in a header, lockup, email, or OG image. Use Dark DX on light surfaces (`#FFFFFF`/`#FAFAFA`) and White DX on dark surfaces (`#09090B`/`#18181B`). Clear space: `0.25x` height; minimum sizes: `16px` favicon, `20px` UI header, `0.25in` print.
4. **No Casual Social Mechanics:** Never build "like" buttons, upvote counters, or youth-group framing. DrashX is a scholarly peer-to-peer reading, commentary, and bookmaking workspace.
5. **No Spinners or Blank Screens (Every Release):** Every async page, panel, popover, infinite-scroll batch, and export preview must render a layout-matched monochrome skeleton via Next.js `loading.tsx` + Suspense or the shared `<Skeleton />` component (`--bg-surface-elevated`). Delay display by ~150ms; cached data renders immediately with zero flash; keep CLS `< 0.1`; disable shimmer under `prefers-reduced-motion: reduce`.
6. **Zero White Flash on Dark Mode (R2c):** Apply `Light`, `Dark`, or `System` theme synchronously before first paint. `next-themes` is planned and not installed; until then use a pre-paint `<head>` script (`attribute="class"` behavior) and `<html suppressHydrationWarning>`. Never resolve initial theme inside `useEffect`.
7. **Responsive Across Phone, Tablet & PC (Every Release):** Build mobile-first with Tailwind v4 breakpoints (unprefixed = Phone `<768px`, `md:` = Tablet `768px–1023px`, `lg:` = PC/Desktop `>=1024px`). Enforce zero horizontal overflow (`scrollWidth <= clientWidth`) at every viewport. Phones **always** render Stacked scripture layout; Tablets and PCs support toggling Side-by-Side or Stacked; Phone and Tablet enforce `44x44px` minimum touch targets on discrete controls.
8. **Single Shared Reference Parser:** Reader search, canonical 301 alias redirects, and R3 commentary auto-links must all call `lib/references.ts` backed by `data/book-aliases.ts` / `book_aliases`. Never build a second parser.
9. **Immutable Base Scripture & Translations:** Hebrew diacritic stripping happens at render time only; never mutate `verses.original_text` or base `verse_translations`. English is JPS 1917 for the Tanakh and the World English Bible (WEB) for the New Testament. Greek is SBLGNT. Project translation edits write only to `project_verse_translations`. The free tier has no translation editing.
10. **Structured JSON Commentary Only (R3):** TipTap/ProseMirror is planned and not installed. When it lands, store commentary as TipTap/ProseMirror JSON (`editor.getJSON()`), never HTML blobs. Auto-linked references render via view-time `Decoration.inline`, without mutating stored JSON.
11. **Review Threads Never Export:** Discussion threads (`Review`) are never included in PDF exports. There is no DOCX export. Resolved threads stay visible in muted `--text-secondary` styling and are never deleted.
12. **Exact Role & Invite Model:** Roles are strictly `owner`, `editor`, `viewer`. Invites grant `editor` or `viewer` only—never `owner`. The last `owner` cannot be removed.

---

## 2. Design Tokens & Tailwind CSS v4 Binding (`app/globals.css`)

Define semantic tokens once under `:root` and `.dark`, and map them via `@theme inline` so utilities (`bg-canvas`, `text-fg-primary`, `border-border-control`, etc.) flip automatically on `.dark` without `dark:` utility duplication.

### Token Rules & Contrast Guardrails
- **Light Elevated Secondary Text:** `--text-secondary` (`#71717A`) falls to `4.40:1` on `--bg-surface-elevated` (`#F4F4F5`). Always use `text-fg-secondary-elevated` (`#52525B`, `7.03:1`) for metadata/labels rendered atop light elevated backgrounds.
- **Interactive Control Borders (WCAG 1.4.11):** `--border-subtle` and `--border-strong` are decorative (`1.00:1–1.91:1`). Always use `--border-control` (`#71717A`, `>=3.08:1` on every Light and Dark surface) on inputs, checkboxes, switches, and outline pill buttons.
- **Dark Elevated Divider Ban:** Never apply `--border-subtle` (`#27272A`) on Dark `--bg-surface-elevated` (`#27272A`)—it is `1.00:1` (invisible). Use `--border-strong` (`#3F3F46`) for decorative edges or `--border-control` (`#71717A`) for controls.
- **Icon-Only Status Tokens:** `--status-confirm`, `--status-warning`, and `--status-error` clear `3.0:1` for graphical icons on inverted monochrome toasts (`#18181B` in Light, `#FFFFFF` in Dark) but must never color text or fills.
- **Monochrome highlights and diffs:** Selection, the active verse, and text diffs use weight, underline, or a tint from tokens (`--highlight-selection`, `--highlight-active-verse`). Do not give them a hue. Hex in the token block below belongs in `app/globals.css`, which is exempt from the no-hex ratchet.

```css
/* app/globals.css */
@import "tailwindcss";
@custom-variant dark (&:where(.dark, .dark *));

:root {
  --bg-canvas: #ffffff;
  --bg-rail: #fafafa;
  --bg-surface: #ffffff;
  --bg-surface-elevated: #f4f4f5;
  --bg-inverted: #18181b;
  --text-primary: #18181b;
  --text-inverted: #ffffff;
  --text-secondary: #71717a;
  --text-secondary-elevated: #52525b;
  --border-subtle: #e4e4e7;
  --border-strong: #d4d4d8;
  --border-control: #71717a;
  --highlight-selection: rgba(24, 24, 27, 0.10);
  --highlight-active-verse: #18181b;
  --focus-ring: #18181b;
  --status-confirm: #16a34a;
  --status-warning: #d97706;
  --status-error: #dc2626;
  --print-black: #000000;
}

.dark {
  --bg-canvas: #09090b;
  --bg-rail: #18181b;
  --bg-surface: #18181b;
  --bg-surface-elevated: #27272a;
  --bg-inverted: #ffffff;
  --text-primary: #ffffff;
  --text-inverted: #18181b;
  --text-secondary: #a1a1aa;
  --text-secondary-elevated: #a1a1aa;
  --border-subtle: #27272a;
  --border-strong: #3f3f46;
  --border-control: #71717a;
  --highlight-selection: rgba(255, 255, 255, 0.14);
  --highlight-active-verse: #ffffff;
  --focus-ring: #ffffff;
}

@theme inline {
  --color-canvas: var(--bg-canvas);
  --color-rail: var(--bg-rail);
  --color-surface: var(--bg-surface);
  --color-surface-elevated: var(--bg-surface-elevated);
  --color-inverted: var(--bg-inverted);
  --color-fg-primary: var(--text-primary);
  --color-fg-inverted: var(--text-inverted);
  --color-fg-secondary: var(--text-secondary);
  --color-fg-secondary-elevated: var(--text-secondary-elevated);
  --color-border-subtle: var(--border-subtle);
  --color-border-strong: var(--border-strong);
  --color-border-control: var(--border-control);
  --color-highlight-selection: var(--highlight-selection);
  --color-highlight-active-verse: var(--highlight-active-verse);
  --color-focus-ring: var(--focus-ring);
  --color-status-confirm: var(--status-confirm);
  --color-status-warning: var(--status-warning);
  --color-status-error: var(--status-error);
  --font-display: var(--font-arimo), sans-serif;
  --font-sans: var(--font-geist), system-ui, sans-serif;
  --font-mono: var(--font-geist-mono), monospace;
  --font-hebrew: var(--font-noto-hebrew), serif;
  --font-greek: var(--font-noto-serif), "Gentium Plus", serif;
}
```

---

## 3. Typography, Bi-Directional Rules & Hebrew Diacritics

### Font Loading (`next/font/google` or `next/font/local` in `app/layout.tsx`)
- Subset and preload all five fonts at build time.
- **Tailwind v4 Gotcha:** Never name a `next/font` variable the same as a `@theme inline` slot (e.g., never set `variable: '--font-sans'` and `--font-sans: var(--font-sans)`). Always use distinct loader names (`--font-arimo`, `--font-geist`, `--font-geist-mono`, `--font-noto-hebrew`, `--font-noto-serif`).
- Serif fonts are reserved **strictly** for original-language scripture; UI, headings, translations, and commentary use sans-serif.

### Screen Type Scale & 5-Step Reader Scaling (R2c)
| Role | Font | Weight | Base Size | Unitless LH | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Display / Page Title | `Arimo` | `600` | `28px` | `1.25` | Volume titles, book openings, hero H1 |
| Section Heading | `Arimo` | `600` | `20px` | `1.35` | Chapter/parashah headers, callout/modal titles |
| Hebrew Scripture (RTL) | `Noto Serif Hebrew` | `400` | `22px` | `2.0` | Scales via Reader Options (`44px` line-box at base) |
| Greek Scripture (LTR) | `Noto Serif` (`Gentium Plus` fallback) | `400` | `18px` | `1.85` | SBLGNT, `lang="grc"`. Scales via Reader Options |
| Reading / Commentary Body | `Geist` | `400` | `16px` | `1.65` | JPS 1917 (Tanakh), WEB (NT), and commentary prose |
| UI Labels & Buttons | `Geist` | `500`/`600` | `14px` | `1.4` | Nav, pills, tabs, breadcrumbs |
| Footnotes & Popover Meta | `Geist` | `400` | `13px` | `1.5` | Footnotes, glosses, review replies |
| Superscript / Keycaps / Morph | `Geist Mono` | `500` | `11px` | `1.2` | Footnote markers, verse IDs, OSHB/MorphGNT, `⌘K` |

- **5-Step Scale Multipliers (R2c):** `0.875x` (Compact), `1.0x` (Default), `1.125x` (Comfortable), `1.25x` (Large), `1.4375x` (Extra Large), plus an optional independent original-language size offset. Always keep `line-height` unitless so diacritics never collide and Phone/Tablet layouts never break at `1.4375x`.
- Persist settings in `localStorage` for visitors and `profiles.reader_prefs` (JSON) for signed-in users.

### BiDi & Hebrew Diacritic Stripping (`lib/hebrew-display.ts`)
- Wrap Hebrew passages in `lang="he" dir="rtl"`. Wrap Greek passages in `lang="grc" dir="ltr"`. The Greek text is SBLGNT.
- Wrap every inline Hebrew phrase inside English commentary, popovers, previews, and shared cards in `<bdi lang="he" dir="rtl">` (`unicode-bidi: isolate`).
- Centralize display-only Hebrew stripping in `lib/hebrew-display.ts` (never inline regexes in components):
  - **Niqqud off:** strip `U+05B0–U+05BC`, `U+05C1–U+05C2`, `U+05C7`.
  - **Te'amim off:** strip `U+0591–U+05AF` **plus** `U+05BD` (Meteg, present in Genesis 1:1 `הָאָֽרֶץ׃`) and `U+05BF` (Rafe) so consonantal mode leaves no stray accent marks.
  - **Always preserve:** Maqaf (`U+05BE`), Paseq (`U+05C0`), and Sof Pasuq (`U+05C3`).
  - Independent toggles must allow keeping vowels while hiding cantillation (and vice versa). Word Study (R2b) always inspects the full pointed token.

---

## 4. Responsive Shell (Phone / Tablet / PC), Iconography, States & Motion

### Iconography (`lucide-react`, planned, not installed)
- Uniform `1.5px` stroke width across all sizes (never `2.5px+` or duotone). Phosphor Regular (`1.5px`) allowed only if a specialized scholarly glyph is absent from Lucide.
- Sizes: `16px` (pills, breadcrumbs, inline verse actions, share items, toast status icons), `20px` (left rail, top bar triggers, bottom command bar), `24px` (empty states).
- Canonical icon map: `book-open`, `library`, `bookmark`, `languages`, `quote`, `file-text`, `message-square-plus`, `message-circle`, `bell`, `share-2`, `sliders-horizontal`, `grip-vertical`, `arrow-up`, `arrow-down`, `command`, `panel-left`, `sun`, `moon`, `download`, `check-circle-2`, `alert-triangle`, `x-circle`.

### Mobile-First Breakpoint Contract (`4px` Base Grid)
- **Phone (`<768px`, unprefixed base Tailwind classes):** Single-column stacked layout, overlay left nav drawer, bottom sheets, compact pill, zero horizontal scroll.
- **Tablet (`768px–1023px`, `md:` Tailwind prefix):** Overlay left nav drawer + slide-over commentary sheet, toggleable Side-by-Side or Stacked reader, desktop-class setup screens reachable in tablet landscape (`>=1024px` landscape tablets naturally inherit `lg:`).
- **PC / Desktop (`>=1024px`, `lg:` Tailwind prefix):** Persistent collapsible left rail, centered parallel or stacked stream, persistent right commentary drawer, full authoring/admin/export suites.

### Shell Geometry by Viewport
| Shell Region | Phone (`<768px`, base) | Tablet (`768px–1023px`, `md:`) | PC / Desktop (`>=1024px`, `lg:`) | Shared Structural Rules |
| :--- | :--- | :--- | :--- | :--- |
| Sticky Top Bar | `56px` height, compact actions + drawer trigger | `56px` height, drawer trigger + full controls | `56px` height, rail collapse toggle + full controls | `1px` bottom `--border-subtle`, `z-index: 30`; `DxMonogram` only, breadcrumb, Options, Bell, Profile, primary CTA |
| Left Navigation Rail | Top-bar triggered overlay drawer | Overlay slide-over drawer | Persistent collapsible (`260px` expanded / `64px` collapsed) | `--bg-rail`, `1px` right `--border-subtle`; recursive tree supporting arbitrary-depth L2 `sections` (`parent_id`) |
| Reading Stream (Stacked) | Full width (zero horizontal overflow) — **forced always** | `720px` max-width centered | `720px` max-width centered | Original text directly above English; `2px` `--highlight-active-verse` left bar on active verse |
| Reading Stream (Side-by-Side) | **Disabled** (auto-switches to Stacked) | Full width, `24px` gutter (row-aligned) | `1120px` max-width, `24px` gutter (row-aligned) | Toggleable via Reader Options or `⌘⇧P` on Tablet & PC |
| Commentary & Thread Pane | Slide-over or bottom sheet | Slide-over sheet (`380px` panel) | Persistent `380px` right drawer | `1px` left `--border-subtle`; Lemma/Box/Callout notes + non-exported Review threads |
| Floating Bottom Command Pill | `calc(100% - 32px)`, `52px` min-h, `16px` bottom offset | `680px` max-w, `52px` min-h, `24px` bottom offset | `680px` max-w, `52px` min-h, `24px` bottom offset | `--bg-surface-elevated`, `1px` `--border-control`, `9999px` radius (`24px` expanded), `z-index: 40` |
| Reader Options & Profile Menus | Bottom sheets | Anchored popovers (or bottom sheets in narrow portrait) | Anchored popovers | Trap focus; restore focus to trigger on `Esc` |
| Inverted Toast Stack | Bottom-center above command pill | Bottom-center above command pill | Bottom-center above command pill | Max `3` stacked (`8px` gap), `9999px` radius, `z-index: 50` |

### Three-Column Capability Matrix (Phone / Tablet / PC)
| Feature | Phone (`<768px`) | Tablet (`768px–1023px`) | PC / Desktop (`>=1024px`) |
| :--- | :--- | :--- | :--- |
| Reading & Infinite Scroll (R2) | Stacked always, zero overflow | Side-by-Side or Stacked, zero overflow | Side-by-Side or Stacked |
| Search, Book Picker & Library (R2, R2e) | Compact pill + drawer + bottom sheets | Floating pill + overlay rail + popovers | Floating pill + collapsible rail + popovers |
| Word Study (R2b) | Tap -> anchored popover / bottom sheet | Tap or pointer hover -> anchored popover | Pointer hover or tap -> anchored popover |
| Commentary Authoring (R3) | Full CRUD (B/I/U/Bullets/`{{fn:N}}`) | Full CRUD + hardware keyboard shortcuts | Full CRUD + keyboard shortcuts |
| Section Introductions (R3) | Read-only inline with section | Readable; inline editing reachable in landscape | Full inline editing (book/chapter/54 parashot) |
| Reorder Notes (R4) | Explicit **Move Up / Move Down** (`44x44px`) | Drag handle + **Move Up / Move Down** fallback (`44x44px`) | Drag-and-drop (`grip-vertical`) + keyboard |
| Translation Editing (R5) | Single-verse quick edit | Single-verse edit; bulk editing reachable in landscape | Single-verse + bulk chapter edit |
| Review Threads, Bell & Invites | Full capability | Full capability (slide-over sheet) | Full capability (`380px` drawer) |
| Social Share (R3b) | Native Web Share API + image download | Web Share API (if supported) or share menu + 1:1 / 9:16 download | Platform menu + copy + 1:1 / 9:16 download |
| Project / Member Admin & Pro Billing | **View-only** | Viewable in portrait; full admin reachable in landscape | Full admin, invites, sharing toggle, billing |
| KDP & L1 PDF Export (R6, L1) | **Desktop-only** (show desktop notice) | Reachable in landscape (stacks setup/preview below `1024px`) | Full `/p/[project-slug]/export` studio. The user picks the trim and Standard or Minimal margins |

### Interactive States, Motion & Toasts
- **States:** Hover (`--bg-surface-elevated`), Pressed (`scale(0.98)` or inverted fill), Disabled (`opacity: 0.45`, `pointer-events: none`, `aria-disabled="true"`), Keyboard Focus (`2px solid var(--focus-ring)`, `2px` offset, `:focus-visible` only).
- **Motion:** Popovers/micro-interactions `120ms ease-out`; rail/drawer `200ms cubic-bezier(0.2, 0, 0, 1)`; toasts `180ms ease-out`. Set all transition/animation durations to `0ms` under `@media (prefers-reduced-motion: reduce)`.
- **Toasts:** Inverted monochrome pill (`--bg-inverted` fill, `--text-inverted` text, `9999px` radius), anchored bottom-center above the command pill (`z-index: 50`), max `3` stacked (`8px` gap). Confirmations (`check-circle-2`, `#16A34A`): auto-dismiss `4000ms` (pause on hover/focus), `role="status"` `aria-live="polite"`. Warnings (`alert-triangle`, `#D97706`) and Errors (`x-circle`, `#DC2626`): persist until dismissed/resolved, `role="alert"` `aria-live="assertive"`.

---

## 5. Feature & Architecture Contracts (R1–L3)

### Routing, SEO & Compliance (R1, R2e–R2g, R3b)
- **Site host:** `NEXT_PUBLIC_SITE_URL`, default `https://www.drashx.com`. No host redirect for now. Switching the canonical host to the apex (`https://drashx.com`) is deferred.
- **Sitemap and metadata list only live pages.** Do not emit sitemap entries, titles, canonicals, or OG tags for routes that are not shipped. Live public pages today are `/`, `/read`, and `/read/[book]/[chapter]`. Planned routes stay out of `app/sitemap.ts` and out of metadata until they exist.
- **Category routes** go under `/browse/` (`/browse/[category]/[subcategory]/[book]`), not at the site root.
- **Confirmation:** `/auth/confirm` is a route handler (it exchanges the code or token hash). The page after confirmation is `/auth/confirmed`.
- **Blocked in `robots.txt`:** `/app`, `/api`, `/invite`, `/login`, `/register`, `/auth/confirm`, `/auth/confirmed`, `/projects`, `/settings`, and private `/p/[project-slug]` workspace routes.
- **301 Redirects:** When pretty URLs ship, preserve `/read/[book]/[chapter]` and book aliases (`/bereishit/1`, `/gen/1`, `/mt/5`) via 301 redirects to the canonical chapter path. Do not add a www or apex host redirect.
- **Metadata & Structured Data:** Live chapter pages get a unique title and description. Tanakh chapters name JPS 1917 (`Genesis 1 — Hebrew & English (JPS 1917) | DrashX`). New Testament chapters name WEB (`Matthew 1 — Greek & English (WEB) | DrashX`). The canonical URL uses `NEXT_PUBLIC_SITE_URL`. `next/og` cards (`1200x630`) use `DxMonogram` only, with no wordmark. JSON-LD on live pages may include `WebSite` + `SearchAction`, `BreadcrumbList`, and `Book`/`Chapter`. Footer social links and `Organization.sameAs` sit behind a feature flag and are omitted while that flag is off. Invite OG cards show `"Austin invited you to collaborate on [Project]"` with zero leaked project text.
- **Analytics & Errors:** Gate GA4 (`sign_up`, `login`, `project_created`, `invite_sent`, `commentary_saved`, `word_study_opened`, `search_used`, `export_started`, `share`, `subscription_started`) behind a monochrome cookie banner. Consent Mode v2 defaults are all denied (`analytics_storage`, `ad_storage`, `ad_user_data`, and `ad_personalization`) until the person accepts. Enable Vercel Web Analytics/Speed Insights and Sentry with PII/user-commentary scrubbing. Mobile targets: `LCP < 2.5s`, `CLS < 0.1`, `INP < 200ms`.
- **Empty Supabase Notice (R1):** App must build and render a non-crashing not-configured notice (with `--status-error` icon) when Supabase env vars are absent.

### Continuous-Scroll Reader (R2)
- Server-render the initial chapter HTML + real crawlable `<a rel="prev">` and `<a rel="next">` links.
- Sync the address bar on scroll exclusively with `window.history.replaceState(window.history.state, '', canonicalPath)`—**never** `useRouter().replace()`, which triggers RSC refetches and scroll jank.
- When prepending a previous chapter on upward scroll, pair CSS `overflow-anchor: auto` with a React `useLayoutEffect` guard that measures `scrollHeight` before prepend and shifts `scrollTop += newScrollHeight - prevScrollHeight` synchronously before paint (prevents jumps on older Safari).
- Omitted SBLGNT verses (Matt 17:21, 18:11, 23:14) must render the WEB English row beside a clean empty Greek cell without shifting verse numbers.

### Search (`lib/references.ts`), Registration & Personal Library (R2, R2d, R2e, R2f)
- `lib/references.ts` resolves English names/abbreviations (`Gen 1:1`, `Gn`, `1 Kgs 2:4`, `Mt 5:3-10`), Sephardi/Ashkenazi transliterations (`Bereishit`, `Bereishis`, `B'reishit`, `Shemos`), Greek transliterations (`Kata Matthaion`), native Hebrew/Greek (`בראשית`, `ΚΑΤΑ ΜΑΘΘΑΙΟΝ`), and Arabic or Hebrew numerals (`בראשית א:א`, including `ט״ו` = 15, `ט״ז` = 16), ignoring case, punctuation, apostrophes, hyphens, pointing, and accents.
- Reference search and the reader apply to all published texts. Use one public Browse texts route, not a separate Library tab or membership toggles. List loaded collections and retain useful direct routes.
- **Registration:** Require Full Name, Email, Password, and an **unticked-by-default** legal checkbox recording `(user_id, slug, version, accepted_at)` in `legal_acceptances`. Re-prompt on legal version bump; show a skippable one-time prompt to legacy accounts missing a display name. Do not ask for religion to access texts.
- **Project context:** Reuse one scripture reader. Select a verse to open commentary; add only a neutral gray selection background, with no verse borders or dividers. Offer Create project in commentary when there is no project, and restore that passage after creation. Allow switching projects without changing the passage. Do not require book selection to create a project; choose an explicit range and books during export. Preserve legacy selections and all authorization checks.

### Word Study Popover (R2b)
- Trigger on pointer hover or touch tap without navigating away. Read anonymous-readable `verse_tokens` directly (no browser-side morphology parsing).
- Greek tokens are SBLGNT. Display surface form, lemma, root (when present), prefixes, suffixes, POS, gender, number, person, tense/stem, and gloss (OSHB + BDB/Strong's; MorphGNT + Dodson/Strong's). Omit absent fields; show `"No lexicon entry available"` if missing.

### Commentary, TipTap Editor & Supabase Realtime (R3, R4, R5, Review)
- TipTap is planned and not installed. Multiple notes per verse across `lemma`, `box`, and `callout` (callout requires a title). Introduction authoring is not part of the free tier.
- Minimal TipTap formatting bar, once TipTap is installed: **Bold**, **Italic**, **Underline**, **Bullet List**, **Insert Footnote (`{{fn:N}}`)**, and RTL Hebrew (`⌘⇧H`) / LTR Greek (`⌘⇧G`) `<bdi>` insertion.
- Auto-link recognized scripture shorthand at render time via TipTap/ProseMirror `Decoration.inline` + `lib/references.ts`. Hover/tap opens a preview showing original text + project English (`project_verse_translations` falling back to `verse_translations`) + **Jump to verse**.
- **Supabase Realtime (`commentaries`, `notifications`, threads):**
  1. Ensure tables are in the `supabase_realtime` publication.
  2. RLS filters events silently, and on RLS-enabled tables `payload.old` contains only the primary key even with `REPLICA IDENTITY FULL`. Never compare non-PK fields on `payload.old`; reconcile state from `payload.new`.
  3. R4 reorder updates `sort_order` in a single transaction (no unique constraint on `sort_order`). Apply optimistic ordering immediately, tie-break deterministically by `(sort_order, id)`, and always call `supabase.removeChannel(channel)` on unmount.

### Social Sharing & `next/og` Satori Guardrails (R2g, R3b)
- First share from a private project triggers a one-time confirmation modal: `"This makes this note publicly viewable at its link."` Respect `projects.allow_sharing` and `shared_commentaries.revoked_at`; serve public share pages through a `SECURITY DEFINER` query returning only the shared note, verse, and project title + `"Read more on DrashX"` CTA.
- Share text format: `**Genesis 1:1** | {excerpt}. {Project title} | DrashX` + UTM link (`utm_source=...`). Strip markup/footnote tokens and trim on word boundaries.
- **Unicode Bold & X Budget Guardrail:** Apply Unicode Mathematical Bold (`U+1D400–U+1D7FF`) **only** to the short verse reference on markup-free targets (X, Threads, Bluesky)—never to the excerpt or plain "Copy text" (screen-reader hazard). Compute X's `280`-char limit using X's weighted length (`23` chars per URL + `2` weight per astral Mathematical Bold character), not naive `.length`.
- **`next/og` (`ImageResponse`) Satori Rules:** Use Flexbox only (no CSS Grid). Load `.ttf` or `.otf` font files via `readFile` (Satori rejects `.woff2`). Draw `DxMonogram` only, with no wordmark. Image routes are exempt from the no-hex ratchet. Visually test generated Hebrew PNGs (`1200x630` OG, `1:1` square, `9:16` story) to verify RTL word order is not reversed.

### KDP hardcover PDF export (R6, L1)
- Desktop (and tablet landscape) `/p/[project-slug]/export`: the user picks the content, the range, the layout, the trim, and the margin preset. Do not hardcode 7×10 as the only size. There is no DOCX export. Exclude `Review` threads. Free projects do not author introductions here; they keep a watermarked PDF.
- **Trims:** 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 (default), and 8.25 × 11 inches. No bleed. Print ink is `#000000` on `#FFFFFF` (never `#18181B`). Print CSS is exempt from the no-hex ratchet.
- **Margins:** the user picks **Standard** or **Minimal**. Keep the numbers in `lib/print.ts` as they are. Today's `kdp-hardcover-7x10` preset is outside, top, and bottom `0.5in` (`KDP_HARDCOVER_OUTSIDE_IN`), with an inside gutter of `0.375in` up to 150 pages, `0.5in` up to 300, `0.625in` up to 500, and `0.75in` above 500 (`kdpHardcoverGutterIn`). The roadmap treats that table as the 7 × 10 **Minimal** preset. **Standard** is the roomier preset from the roadmap: 0.75 in outside, 0.75–0.85 in top and bottom, and an inside gutter of 0.85 in (75–150 pages), 0.95 in (151–300), 1.05 in (301–500), and 1.15 in (501–550). Add Standard beside the Minimal figures. Do not replace them.
- **Typography:** English `10.5pt/14.5pt`, Hebrew and SBLGNT Greek `12pt–13pt/18pt` (embedded fonts, Hebrew shaped inline RTL), dynamic per-page footnotes `8.5pt/11.5pt` under a `0.5pt #000000` rule (never read stored footnote numbers), running headers and folios `8.5pt` suppressed on chapter openers.
- **Playwright (planned, not installed):** When the pipeline exists, always `await document.fonts.ready` before measurement or export, and call `page.pdf({ preferCSSPageSize: true, printBackground: true })`.
- **Page-Count Validation:** `<75` pages -> persistent warning toast naming the exact page count and KDP's 75-page minimum; `>550` pages -> persistent warning toast naming the exact count and recommending splitting volumes. Under **L1**, permit downloading outside `75–550` pages clearly labeled as a non-KDP PDF.
- **Billing (L0, L3):** Free is 1 project, 1 collaborator, no translation editing, no introduction authoring, and a watermarked PDF. Pro is scoped strictly to one `project_id` (viewers and editors are never billed separately; a lapsed Pro reverts to Free without deleting data).

---

## 6. Keyboard Shortcuts, Accessibility & Microcopy

### Canonical Shortcut Map & WCAG SC 2.1.4 Toggle
Render keycaps in `Geist Mono 500` (`11px`). Suspend all single-key shortcuts (`J`, `K`, `N`, `E`, `C`, `?`) inside `<input>`, `<textarea>`, `<select>`, and `contenteditable` AND provide a persisted **`Enable single-key reader shortcuts`** toggle in `/settings` and at the top of the `?` modal (required for WCAG 2.1/2.2 Level A SC 2.1.4).

| Action | macOS | Win/Linux | SC 2.1.4 Single-Key Toggle |
| :--- | :--- | :--- | :--- |
| Focus bottom search / command pill | `⌘ K` | `Ctrl K` | Always active |
| Next / previous verse | `J` / `K` | `J` / `K` | Controlled by toggle |
| Next / previous chapter anchor | `⌥ ↓` / `⌥ ↑` | `Alt ↓` / `Alt ↑` | Always active |
| Toggle left rail | `⌘ \` | `Ctrl \` | Always active |
| Toggle Side-by-Side vs. Stacked | `⌘ ⇧ P` | `Ctrl Shift P` | Always active |
| Toggle Light / Dark theme | `⌘ ⇧ L` | `Ctrl Shift L` | Always active |
| Toggle right commentary drawer | `⌘ .` | `Ctrl .` | Always active |
| Add commentary note on active verse | `N` | `N` | Controlled by toggle |
| Insert RTL Hebrew / LTR Greek `<bdi>` | `⌘ ⇧ H` / `⌘ ⇧ G` | `Ctrl Shift H` / `G` | Always active |
| Quick-edit translation on active verse | `E` | `E` | Controlled by toggle |
| Save active commentary or reply | `⌘ Enter` | `Ctrl Enter` | Always active |
| Open review thread on active note | `C` | `C` | Controlled by toggle |
| Share active commentary | `⌘ ⇧ S` | `Ctrl Shift S` | Always active |
| Open KDP export studio (desktop) | `⌘ E` | `Ctrl E` | Always active |
| Open shortcut reference | `?` | `?` | Controlled by toggle |

### Accessibility & Microcopy Rules
- **Touch Targets (Phone & Tablet):** Minimum `44x44px` hit area on all discrete buttons, toggles, Move Up/Down controls, notifications, and share triggers on touch viewports. Inline word-study tokens in running text rely on WCAG 2.2 SC 2.5.8's inline exception (Hebrew base `22px x 2.0` naturally provides a `44px` band).
- **Focus & Screen Readers:** Trap focus in modals/sheets/menus and restore focus to the triggering element on `Esc`. Include `lang="he" dir="rtl"` / `<bdi>` and `lang="grc" dir="ltr"` (SBLGNT) inside popovers, previews, and shared cards.
- **Microcopy:** Buttons use `Verb + Noun` (`Export PDF`, `Add to library`, `Move up`, `Resolve thread`, `Copy invite link`). Toasts stay under 10 words stating outcome + next step (`"62 pages — KDP hardcover requires at least 75"`). Permanent or public actions (`Delete note permanently` with `#DC2626` `x-circle`, first-time public share) require explicit confirmation. Do not use "established" or "relied on by" marketing copy.

---

## 7. Component Contracts, `DS-GAP` Protocol & PR Verification

### Component Discipline (`app/components`)
- Components live in `app/components`. Build thin, JSDoc-documented wrappers with strict discriminated-union props (e.g., `PillButton` `variant: 'primary' | 'secondary' | 'ghost' | 'icon'`; `InvertedToast` `status: 'confirm' | 'warning' | 'error' | 'neutral'`).
- Do not expose uncurated `{ ...rest }` style-override spreads or import vendor UI primitives directly inside `app/` pages.
- The no-hex rule is a ratchet or baseline, not a hard CI failure on existing code. Recommended CI linters: `@evilmartians/design-lint` (Oxlint/ESLint for Tailwind v4) + Stylelint `color-no-hex` + per-file migration ratchets (0 new violations on a pull request). Exempt `next/og` image routes, print CSS, and `app/globals.css`.

### Sanctioned Flexibility: The `DS-GAP` Protocol
When a roadmap task (e.g., R2e library tree or L2 six-level Talmud rail) requires a layout or variant absent from `app/components`, **do not** invent ad-hoc hex colors or undocumented one-off components:
1. Compose the closest existing primitive using semantic tokens only.
2. Add an inline comment: `{/* DS-GAP(GXX): concise reason */}`.
3. Register the matching entry in `design/ds-gaps.json` (`{ "id": "GXX", "title": "...", "file": "...", "release": "R2e", "status": "open" }`).
4. Keep inline `DS-GAP` comments and `design/ds-gaps.json` strictly 1:1 (enforced in CI).

### Mandatory GrokBot Pre-PR Verification Checklist
Run before marking any UI task complete:
- [ ] **Tokens & Lint:** No new raw hex values, Tailwind palette color classes, or local `dark:` color overrides outside the exempt files (`next/og` image routes, print CSS, `app/globals.css`). Existing violations are a baseline, not a CI failure. No `--border-subtle` on dark `#27272A` surfaces.
- [ ] **Brand:** `DxMonogram` only. No wordmark in the header, in emails, or in OG images.
- [ ] **Highlights and diffs:** Monochrome. Weight, underline, or a tint from tokens. No hue.
- [ ] **Loading & Motion:** Zero spinners; `<Skeleton />` matches layout with ~150ms delay and static `prefers-reduced-motion` state.
- [ ] **Full Responsive Viewport Matrix (Light & Dark):**
  - **Phone (`375px`):** Stacked scripture enforced, `scrollWidth <= clientWidth`, bottom sheets open cleanly, `44x44px` touch targets, largest font step (`1.4375x`) wraps cleanly.
  - **Tablet (`768px` portrait & `1024px` landscape):** Overlay left rail and slide-over commentary sheet work smoothly, Side-by-Side (`24px` gutter) and Stacked both render with zero overflow, `44x44px` touch targets preserved, desktop-class setup screens reachable in landscape.
  - **PC / Desktop (`1280px`):** Collapsible left rail (`260px`/`64px`), `1120px` Side-by-Side / `720px` Stacked stream, persistent `380px` right drawer, `680px` floating command pill.
- [ ] **Multi-Script & Accessibility:** `lang="he" dir="rtl"`, `<bdi>`, SBLGNT with `lang="grc" dir="ltr"`, meteg (`U+05BD`) and rafe (`U+05BF`) stripped when cantillation is off; `:focus-visible` intact; SC 2.1.4 single-key toggle respected.
- [ ] **Gap Ledger:** Every `DS-GAP(GXX)` comment has a matching `design/ds-gaps.json` entry.
