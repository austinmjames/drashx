# Milestone 7 — mobile and offline

Native mobile and desktop apps with offline reading and sync.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #033 — Offline reading, writing, and sync

`[7][p2] [Planned] #033 (x1): Offline reading, writing, and sync`

### L4 — Offline foundation and installable web app (PWA)

Added Dec 14, 2026 (Austin, 1:20 AM). First item of the Apps phase, after L0 and L3. It is shared by the web app, the desktop app (L5) and the mobile apps (L6), so it ships before them.

**Scope.** The web app becomes installable and works offline. A signed-in user can download the books they choose, read them, and write commentary, footnotes, translation edits and book pages with no connection. Changes are kept on the device and synced to Supabase when the connection returns.

**Acceptance.**

- The site has a web app manifest and a service worker. Browsers that support installation offer an install prompt, and the installed app opens in its own window with the DX icon (R2h). The service worker caches the app shell and static assets, and updates without losing unsynced changes.
- A signed-in user can download one book, several books, or a whole project for offline use, with a size estimate before download and a way to remove a download. The download includes the original text (WLC or SBLGNT), the base translations (JPS 1917 and WEB), the project's translation and its footnotes, commentary, footnotes, sidenotes, introductions and book pages, plus word-study data for those books if R2b has shipped.
- Offline, the user can read downloaded books, use word study for them, and add, edit, reorder and delete commentary, footnotes, sidenotes and translation edits. Search works within downloaded books.
- Offline changes show as pending, and a sync status (offline, syncing, synced, or needs attention) is visible. When the connection returns, pending changes upload in order, and remote changes download.
- Conflicts: metadata (titles, order, settings, include flags) uses field-level last-writer-wins by server time. Rich text that two people changed while one was offline is merged when it can be merged without loss; otherwise both versions are kept, and the user is shown a "conflict copy" to choose or combine. No edit is silently lost.
- Permissions are checked again on sync. A change made offline by someone who has since lost Edit access, or been removed from the project, is rejected on sync, kept on the device as a local copy the user can read or copy out, and reported in the sync status.
- A signed-in session stays valid offline for a limited time (for example 30 days), so the user can keep writing without signing in again. Signing out, or the session ending, locks the offline data on that device until the user signs in again.
- Deleting a project, or removing a member, removes that project's offline data from the device on the next sync.
- Exports (R6) need a connection, except for local export in the desktop app (L5).
- Light and dark themes, phone layout and skeleton loaders as usual.

**Licensing.** Offline copies of the texts are allowed. Per `data/texts/NOTICE.md`, the WLC underlying text and JPS 1917 and WEB are public domain, and OSHB and SBLGNT are CC BY 4.0, which allows copying and redistribution with attribution. The offline download and the apps keep the attributions from `NOTICE.md`, in an About or Attributions screen. Word-study data (R2b) must be checked against its own sources' licenses before it is included in downloads.

**Schema and architecture.** The local store is IndexedDB on the web and in the installed PWA, through a library such as Dexie. L5 and L6 use SQLite on native, behind the same storage interface, so the sync engine is written once. The sync engine keeps an outbox of pending changes per device, each with a client change id so a retried upload is not applied twice. Synced rows carry `updated_at` and an integer `version`, incremented on each write, so the client can tell whether its copy is stale. Rich text merge uses a three-way merge of the TipTap JSON; if real-time collaborative editing with Yjs (CRDT) exists by then, the same Yjs documents are used for offline merges instead. Uploads go through Supabase with the user's session, so row-level security re-checks permissions. Downloads pull rows changed since the last sync time. No service role key is ever shipped to a client. Depends on R3, R4, R5, R5b and R5c for the data it stores, and on R2h for the app icons.

## #034 — Desktop app with local PDF export

`[7][p3] [Planned] #034 (x1): Desktop app with local PDF export`

### L5 — Desktop app for offline writing

After L4.

**Scope.** A downloadable desktop app for Windows, macOS and Linux, so users can write offline in a dedicated window. It wraps the same Next.js UI as the web app.

**Acceptance.**

- Installers are available for Windows (installer), macOS (universal, Apple silicon and Intel) and Linux (AppImage or .deb). The download page on drashx.com links to them.
- The app uses the L4 offline store and sync engine, with SQLite on disk. Everything in L4's offline acceptance works in the app.
- The app can export the KDP PDF (R6) locally, without a connection, using the same print composer.
- A project can be saved as a backup file (`.drashx`) and opened again, including on another computer. The file holds the project's translations, commentary, footnotes, sidenotes, book pages and settings. Opening a backup creates a new project or restores into the same one, and never overwrites another project without asking.
- The app updates itself. Updates are signed, and an update does not lose unsynced changes.
- macOS builds are signed and notarized, and Windows builds are signed, so the operating systems do not warn that the app is from an unknown developer.
- Keyboard shortcuts for common actions, and native menus.

**Schema and architecture.** Built with Tauri, which is preferred because it uses the system web view and produces small installers. Electron is the fallback if the system web views render Hebrew, Greek or print layout differently across platforms. The Next.js app is exported as static assets where possible; features that need the server (auth callbacks, export on the web) call www.drashx.com. The `.drashx` file is a zip archive with a JSON manifest and the project data. Auto-update uses Tauri's updater with signed releases, published through GitHub Releases. Depends on L4.

## #035 — Android and iOS store apps

`[7][p3] [Planned] #035 (x1): Android and iOS store apps`

## #036 — Decide mobile Pro purchase approach

`[7][p3] [Planned] #036 (x1): Decide mobile Pro purchase approach`

## #037 — Optional push for collaborator activity

`[7][p4] [Planned] #037 (x1): Optional push for collaborator activity`

### L6 — Android and iOS apps

After L4. Can be built alongside L5.

**Scope.** Android and iPhone/iPad apps, published on Google Play and the Apple App Store, for reading and for writing commentary and footnotes offline.

**Acceptance.**

- The apps are built and submitted to Google Play and the Apple App Store. Store listings, screenshots and privacy labels are complete (see blockers).
- The phone UI is reading-first: the reader opens first, with the verse, translation and commentary easy to move between, and a quick way to add or edit a commentary or footnote. Tablet layouts use the wider screen.
- The apps use the L4 offline store and sync engine, with SQLite on the device, and meet L4's offline acceptance.
- Signing in works in the app, including the offline session from L4.
- Optional: push notifications for collaborator activity (new commentary, comments, replies), using Firebase Cloud Messaging on Android and Apple Push Notification service on iOS, with notification settings on the profile.
- The apps show the text attributions (L4, Licensing).
- Pro purchase follows the decision below.

**Pro purchases.** Apple and Google have rules on selling digital subscriptions inside apps, and they charge a commission. Options: sell Pro only on the website and let the apps act as reader apps that show what the account already has, or offer in-app purchase. Rules change and differ by country. This is flagged as a decision for later, before submission. Until it is decided, the apps do not sell Pro and do not link to web checkout where the store rules forbid it.

**Schema and architecture.** Built with Capacitor, which is preferred because it wraps the same web app and reuses the L4 code. React Native or Expo is the fallback only if Capacitor cannot meet performance or platform needs. Push notifications need a device token table (`push_devices`: user id, platform, token, updated_at) and a server function that sends notifications from the existing notifications (Review release). Depends on L4 and, for push, on the Review release's notifications.

## #038 — App store accounts and signing blockers

`[7][p2] [Planned] #038 (x1): App store accounts and signing blockers`

### Apps phase — blockers only Austin can clear

These are needed before L5 and L6 can be released publicly. Development can start without them.

- **Apple Developer Program** account (US$99 per year), for App Store submission, iOS signing, and macOS signing and notarization.
- **Google Play Console** developer account (US$25, one time), for Google Play submission.
- **Code-signing certificates:** a Windows code-signing certificate (OV, or EV for immediate trust with SmartScreen), and the Apple Developer ID certificate for macOS, which comes with the Apple Developer account.
- **App store listings and privacy:** app names, descriptions, screenshots, support URL, and privacy labels (Apple App Privacy and Google Play Data safety), based on the privacy policy (R2f).
- **Decisions:** the Pro purchase approach in the mobile apps (L6).
