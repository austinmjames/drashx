// Prevent indexing all private/auth routes, including redirects and handlers.
export const nonIndexableRoutes = [
  "/account", "/admin", "/api", "/app", "/auth", "/invite", "/join", "/legal/accept",
  "/login", "/messages", "/p", "/profile", "/projects", "/register", "/review", "/settings",
] as const;


// Only the bare guest form URLs can be crawled to observe their noindex marker.
// Keep auth parameters, token URLs, and all project routes crawl-blocked.
export const crawlableNoindexPages = ["/login", "/register"] as const;
// Robots patterns are prefix matches, not the route-segment matches used by
// Next headers. A bare /p would unintentionally block /pricing and /people.
// Block exact roots, their query variants and their descendants separately.
const crawlableRootSet = new Set<string>(crawlableNoindexPages);
export const privateCrawlRules = nonIndexableRoutes.flatMap(path => [
  ...(crawlableRootSet.has(path) ? [] : [`${path}$`]),
  `${path}?`,
  `${path}/`,
]);

/** Searches and filters change what these pages show, so those addresses stay out of search results.
 *  Links back to a subject (group) and campaign tags show the same page, so its canonical address covers them. */
export const researchVariantHeaders = [
  ["/research/topics", "q"], ["/research/topics", "collection"], ["/research/topics/:id", "collection"],
  ["/research/people-places/:id", "page"], ["/research/maps", "place"], ["/research/timeline", "place"],
].map(([source, key]) => ({ source, has: [{ type: "query" as const, key }], headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }] }));
