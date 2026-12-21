// Prevent indexing all private/auth routes, including redirects and handlers.
export const nonIndexableRoutes = [
  "/account", "/api", "/app", "/auth", "/invite", "/legal/accept",
  "/bookmarks", "/login", "/p", "/projects", "/register", "/settings",
] as const;


// Only the bare guest form URLs can be crawled to observe their noindex marker.
// Keep auth parameters, token URLs, and all project routes crawl-blocked.
export const crawlableNoindexPages = ["/login", "/register"] as const;
