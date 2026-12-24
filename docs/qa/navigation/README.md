# #390 mobile navigation study

The prototype is a synthetic local interaction study, not an app route or a production data source. Open `mobile-prototype.html` in a browser and choose More → Prototype controls to compare the two layouts. Example content is illustrative only.

## Audit and decision

The shared `SiteHeader` uses a logo, inline search-scope selector, passage/search input, three adjacent project-reader controls (book picker, display settings, project switch). At 320 CSS px the three 44 px targets alone consume 132 px. The signed-in rail's mobile counterpart opens a floating grid that overlays scripture. The desktop rail has space and should stay. #385 fixes parity, not layout; preserve its stable project context and routes.

| Model | Primary destinations | Tradeoff |
| - | - | - |
| A | Editor, Research, Review, Projects, More | Direct access to all recurring author tasks; 64 px per slot at 320 px. |
| B | Editor, Review, More | More horizontal room, but extra menu step for two recurring tasks. |

Choose A. Until real #389 queue is accessible to the signed-in account, show only Editor, Research, Projects, More. Never ship a dummy or fake badge. When enabled, Review goes between Research and Projects, also in desktop rail; desktop remains top bar + side rail. Reuse notification counts and the permission-safe queue rather than two inboxes.

- Phone top bar: DX, flexible search/passage field, one overflow. Search scope appears in active search, not permanently crowding resting passage. Overflow offers labeled Browse books, Reader options (only on reader), Switch project; reuse real dialogs, close preceding menu first; restore focus to visible trigger. Research provides access to the broader library. Keep the existing direct desktop tools.
- Phone navigation: reserve the actual bar in the layout, no floating button or grid; familiar selected pill, restrained text, 44px minimum, safe area. More groups Articles, Profile, Settings. Export is a contextual Project Details (Basic details) action on both phone and desktop and every unavailable item remains clearly unavailable. Research remains a scoped menu with Texts, Resources and Notebook. Context-sensitive project actions require an authorized project. Don't swap destinations on route transition. Signed-out/public route uses separate guest navigation; home stays clean.
- Focused authoring sheets and software keyboard must not expose or cover global navigation. Existing unsaved draft guard, selected verse, project resume, back behavior and focus restoration remain. Deep links in #389 must preserve queue scroll/filter and jump to exact reply. Desktop expanded/compact rail retains hover/focus semantics and Settings pinned at bottom.

## Prototype evidence

Playwright bundled Chromium: 320x650, 390x844, 430x932, 844x390 in touch mode; 5/3 nav destinations, open reply, resolve, return, distinct mention/read state, More, dark theme, browse/jump all passed. Search widths 204/274/314 px at phone widths, no page overflow. This is interaction design evidence only. Actual authorization, search, saving, device keyboard and native touch remain implementation QA. Verify 320/390/430, landscape, dark/forced colors, desktop, no project, memberships, real route transitions and saved draft navigation. Ensure no persistent overlay obstruction or new system of modal stacks. No fake user data, no new permissions.

## Latest workspace context decision (#394 / #265)

Supersedes the prototype's Projects bottom-tab position: the active project is the first desktop rail control and a persistent narrow mobile row below Search. Both open the same authorized switch/manage/create menu. The mobile bottom bar contains Editor, Research, Review (only if available), and More. The public signed-out Home uses a separate visitor bar and never renders project identity; the desktop marketing home has no workspace rail.

There is exactly one visible selector; if no project is available, the primary action is Create project. Project context remains visible as a read-only identity in a full-screen mobile commentary/articles panel and expanded writing editor. Preserve passage and drafts when switching, use a stable account-scoped context, and never disclose an unauthorized project. Badge settings are owner-only, with a sticky live preview, shape and symbol choice tiles, independent color swatches, and safe automatic fallback until the badge table exists. All viewers of an authorized project see the same saved badge.

QA includes 320/390/430/844 landscape/1280, project switching then settings and reload, guest/no project, protected role regressions, and profile save/reopen. The fixed mobile bar delays visibility briefly after a text input blurs so it cannot intercept the same tap at the bottom of an editor. Verify actual profile panel navigation, no data loss, no horizontal overflow, mobile focus, and saved badge appearance across selector, menu, list and reader.
