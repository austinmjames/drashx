# Browsing by religion
- Start from Read on a phone or the book browser in the top search. Jewish profiles start at Judaism; Christian profiles start at Christianity. Guests and other profiles see All religions. A chapter shortcut still starts at the book already open.
- Choose Judaism → Tanakh → Torah → Bereishit or Christianity → Old Testament → Genesis. Both reach the same book/chapter, inside the active project when applicable. Display names follow the selected religion in the browser and the profile setting in the reader. Browsing under another religion does not change a profile, membership, translation, or project setting.
- All religions remains a single sticky action even when a list scrolls. The arrow returns one level and restores focus. Closing the browser restores focus to its launcher.
- Public Browse uses the same paths. Existing browse URLs and sitemap remain intact. Religion-specific book listings canonicalize to the existing book page; their chapter links point to the existing reader. Filter changes never persist or make anyone's profile public.
- Acts and Revelation open their chapter lists directly, not through an extra same-name screen.
- The Old Testament lists the currently loaded 39 books in a common Christian sequence. It does not claim every Christian denomination shares an identical canon. There is no placeholder religion for a corpus that is not yet available.

Verification:
- `node --import tsx scripts/verify-tradition-browse.ts` and `node --import tsx scripts/verify-public-seo.ts`.
- Build with the fixture URL and publishable key from `typed-reader-search.md` and run `DRASHX_FIXTURE_API_PORT=<same port> DRASHX_TEST_START=start node scripts/verify-typed-search-browser.mjs`. It checks both public paths, project-preserving navigation, signed-in presets and guest discovery, 44px controls, and no horizontal overflow.
- With the app running, run `DRASHX_TEST_URL=<app URL> node scripts/verify-reader-navigation.mjs` for keyboard and mobile entry/regression.
