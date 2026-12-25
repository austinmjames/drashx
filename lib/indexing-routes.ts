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
