// Keep crawler exclusions and response headers aligned for non-public routes.
export const nonIndexableRoutes = [
  "/account", "/api", "/app", "/auth", "/invite", "/legal/accept",
  "/login", "/p", "/projects", "/register", "/settings",
] as const;
