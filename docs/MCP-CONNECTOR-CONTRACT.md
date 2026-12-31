# AUS-276 — unmounted AI connector foundation (2.0)

**Not launch-ready or directory-ready.** This isolated implementation has no
app route, external user/registration submission, client registry entries,
provider activation, hosted SQL, or billing changes. Both database controls
default off. Public reading on DrashX remains unaffected.

## Protocol and source boundaries
- Official pinned MCP TypeScript server SDK 2.6.0 handles modern 2026-07-28
  streamable HTTP and legacy 2025-11-25 stateless compatibility. The unmounted
  handler accepts only POST at fixed canonical resource URL, rejects unknown
  origins, cookies, URL tokens, arbitrary Supabase JWTs and long-lived streams,
  bounds body and response, verifies per-request dedicated resource token,
  strips raw authorization/trace metadata before SDK, no SDK logger or
  exporters, uses explicit per-request scope, no persistent response cache.
- `scripture:read` offers exact original text or scoped book search, free
  account grant (not paid), no private manuscript. Explicit 39+27 core OSIS
  allowlist plus existing licensed offline catalog, exact unaltered Hebrew/
  Greek text and attribution, omitted/split/held data fail closed.
- `draft:commentary` / `draft:translation` require explicit one-project grant,
  current confirmed nonanonymous account, legal acceptance, actual role and
  canonical owner, private project, licensed canonical original and exact
  original SHA-256; translation current editable source rights. Input is
  bounded plain text, source from bundled source + actual DB match. No
  direct manuscript edit, public share, or status other than unverified.
- DB per-actor idempotent request ledger, 20 distinct drafts/day and 100
  active drafts, source and client provenance, owner-private inbox/removal.
  Removal clears title/body/source association and retains minimal tombstone
  for same-ID retry. No raw credential or conversation metadata returned.

## Dedicated OAuth boundary (never issue general Supabase session to clients)
Official [MCP authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization),
[HTTP binding](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http),
[RFC 7636](https://www.rfc-editor.org/rfc/rfc7636),
[RFC 9700](https://www.rfc-editor.org/rfc/rfc9700),
[RFC 9728](https://www.rfc-editor.org/rfc/rfc9728).
[Supabase OAuth docs](https://supabase.com/docs/guides/auth/oauth-server/oauth-flows)
currently note custom scopes are planned; direct Supabase OAuth tokens may
reach existing Data API RLS. Do not enable those tokens for third parties.
- Dedicated opaque 256-bit access/code/refresh values distinct prefixes,
  only hashes persisted in private tables, fixed resource audience,
  access 15min, code 5min, grant/refresh max30d, issued-token capability
  fixed + fresh current permission checked each resource request. Verified
  static registered public clients only (registry empty), HTTPS exact URI,
  S256 challenge only, opaque state 1–2048 chars; no wildcard, redirect
  URI fetch, DCR, CIMD resolution or client secrets in this slice.
- The grant-issuing core is now private and cannot be invoked directly by any
  API role. The unmounted consent adapter requires a verified Supabase
  actor/session (including the live Auth session ID), a short-lived
  HMAC-SHA256 intent bound to the exact registered client, redirect, PKCE,
  resource, project and scopes, and explicit same-origin POST approval.
  Register the executor-only hashed receipt before showing the consent review;
  the actor-bound RPC consumes it under a row lock and creates a code in the
  same transaction. Denial consumes the receipt without creating a grant.
  Neither route nor schema stores the raw signed envelope, OAuth state, code
  or signing key. Consent response uses 303 to the exact registered target,
  with state and issuer, never forwards the credential-bearing POST body.
  Missing/expired/foreign-session/replayed/tampered intents, changed client
  labels, or revoked sessions are rejected. Intent registration is capped
  per actor; endpoint budgets are fixed enum buckets with no IP/body data.
  Executor-only `mcp_exchange_code` and
  `mcp_rotate_refresh` require exact client/resource, actual verifier
  S256 calculated on server, single-use code/refresh under row locks,
  reuse revokes grant, current scope contraction, short token lifetimes
  and bounded refresh issuance. No plaintext token in DB/API dumps.
- `mcp_rate_scope` atomic global120/min and current actor30/min, unknown
  tokens count globally only, one-hour rolling operational counters, no
  raw query, token hash, IP, or analytics content. `mcp_store_draft`
  executor-only revalidates token and actual authority within transaction.
  `my_mcp_grants`, `revoke_my_mcp_grant`, `my_mcp_drafts`, `remove_my_mcp_draft`
  signed-in own-only access independent of feature toggle. No public
  registration or token endpoint is exposed. The unmounted token adapter
  enforces bounded URL-encoded POST, strict public-client forms, exact
  resource/redirect, actual PKCE verifier, hash-only exchange/rotation,
  no cookie or authorization header, no-store and fixed endpoint budget.
  The approved-origin discovery descriptor supports code/refresh,
  S256, public-client token auth and authorization response issuer;
  it does not advertise unimplemented registration.
- Dedicated least-privilege NOLOGIN `drashx_mcp_executor` has only seven
  reviewed MCP RPC EXECUTE grants; it cannot directly read/write app/auth
  tables, create schema objects, call unrelated app routines, or complete
  actor consent. Broad service_role is not granted these MCP functions.
  No LOGIN role, membership, password, DSN or service key is provisioned.
  Existing analytics/recovery environment fences reject
  `SUPABASE_SERVICE_ROLE_KEY`; never add it to the web runtime for MCP.
  A separately approved dedicated login and exact role check must precede
  production wiring, with no shared elevated connection or credential.
- Next: independently review security, mount actual HTTPS consent UI and
  exact authorization/token/discovery/protected resource metadata routes.
  Wire verified Supabase sessions, dedicated executor credentials, endpoint
  rate budgets, no sensitive logs, CSP and no third-party consent assets.
  Verify provider-specific registration/CIMD/DCR if approved and explicit
  per-project management/review UI. Test replay/concurrency and real
  end-to-end OAuth for each target client before launch.
  Actual issuer metadata only once approved and working. No marketplace
  submissions or external accounts without owner authorization; no fee
  or Pro billing changes. No automatic draft application or export.
