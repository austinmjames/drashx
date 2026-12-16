# Typed reader search design audit

The aim is one clear starting point, not a search field plus a competing chapter toolbar.

| Finding | Change |
| --- | --- |
| The header and the reader toolbar both appeared to represent the current passage. | Put the top-visible passage in the header field and remove the separate reader toolbar. Keep mobile Read for browsing, a book button on wider screens, and Reader options in the header. |
| The filter and Reader options looked alike on a phone. | Use a separate search-type icon and a named native picker. Active categories use their own icon; wider screens show the category name. |
| Mixed results are hard to distinguish by name alone. | Label result types and keep the order stable: verses, articles, commentary, and public users. Limit the list to four items and announce the count for assistive technology. |
| A chapter or collection label could look stale or noisy. | Update the header when the top-visible chapter changes, without rewriting typed input. Show the collection label only in chapter 1, and use the selected naming convention in both the header and reader. On other pages show “Search DrashX.” |
| Project results could feel like a dead end if they opened the general reader. | Link straight to the article or to the matching commentary card and retain project context. Do not search a private project without membership. Only explicitly discoverable public profiles are eligible. |

Local audit uses disposable content on phone, tablet and desktop in both color schemes. Check discoverability of the book picker, turn-taking between dropdown and header controls, target sizes at 320 px, keyboard navigation and dismissal, readable type labels, empty/loading states, and matched passage links. Hosted deployment and migration verification are still required.

For a production-mode fixture run, use the same disposable API address from build through runtime; the homepage otherwise sees configuration change after prerendering.

```sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:4551 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=fixture npm run build
DRASHX_FIXTURE_API_PORT=4551 DRASHX_TEST_START=start node scripts/verify-typed-search-browser.mjs
```
