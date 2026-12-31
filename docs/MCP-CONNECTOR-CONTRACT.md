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
- The unmounted executor bridge uses only fixed bound SQL statements,
  starts a transaction, SET LOCAL ROLE on the dedicated no-login executor,
  confirms the exact configured non-inheriting login and its one non-admin
  SET-enabled membership, commits before returning success, and rolls back/
  discards failed connections. It exposes six typed operations; the atomic
  resource-rate RPC is used rather than direct scope probing. No broad query
  interface or raw driver errors are passed to route code.
- The unmounted app-session bridge requires authenticated `getUser()` and
  verified `getClaims()` agreement (issuer, subject, nonanonymous identity,
  active session ID, audience, expiry); it re-verifies the same session
  before fixed actor-bound consent RPCs without passing raw JWTs.
- The production-pinned configuration fails closed unless exact Vercel and
  Supabase project, origin/resource and explicit flag match. Narrow login
  and exact approved Supabase executor host/project/port are validated; driver
  TLS verification and bounded pool/timeouts cannot be overridden by URI
  parameters. The signed-intent key is independently required. The lazy
  node-postgres driver factory pins a single config and caps the process
  pool at two; the unmounted Next bridge creates a fresh cookie-bound app
  client per request. No actual driver credential is configured and no route
  imports these bindings.
- Draft-capable authorization begins with a separate five-minute,
  domain-separated signed selection envelope bound to the verified client,
  request, actor/session and current registry label. Its MAC cannot be used
  as final consent. The actor-only fixed RPC lists keyset-paginated eligible
  private project IDs/titles (max 50; UI 24) and resolves one exact selected
  project. Both derive actor and live session from verified Auth, check
  current legal/community permission and default-off controls, restrict all
  requested draft types, and reveal no private manuscript or other user data.
  The executor, anon and service roles cannot call the selector. No project
  RPC for read-only scope. No browser-provided title, actor or raw state URL.
  The unmounted selection form has no preselected radio; paging and cancel
  are separate, bounded same-origin POSTs. Cancel emits access_denied only.
  Selection envelopes may page until expiry but convey no grant; an exact
  current title lookup and same-session recheck precede the separate final
  single-use review receipt. SQL rechecks authority when granting.
- Synthetic composed tests exercise selection → review → consent/PKCE/token → real
  Streamable HTTP SDK source lookup and private draft; static approved
  registry required and empty/invalid registry yields no bindings. The
  unmounted final review card shows client/project and exact requested
  permissions, safe Cancel plus explicit Allow access, no external assets.
- Unmounted exact HTTP boundary dispatches only canonical www paths and
  methods: GET `/.well-known/oauth-authorization-server/oauth`,
  `/.well-known/oauth-protected-resource/api/mcp` and `/oauth/authorize`;
  POST `/oauth/select-project`, `/oauth/consent`, `/oauth/token` and
  `/api/mcp`. No alternate host/encoded path/query aliases, CORS, app
  cookies on protocol endpoints, or unreviewed redirects. Disabled bindings
  return 404 before Auth/DB. Signed-out authorization deliberately uses a
  local sign-in link with **no** next/return URL or raw query: restart from
  the requesting app after sign-in; no continuation storage or implicit
  third-party redirect. Browser POST must have exact same origin and real
  app session. A 303 is accepted only for the registered exact callback
  and issuer, including its existing ordered decoded query entries.
- The standalone selection/review HTML uses the existing React cards,
  static responsive neutral styling in a hash-pinned CSP, no scripts,
  images, fonts, analytics, external requests or app layout. No-store
  (browser and CDN), noindex, frame denial and restricted permissions
  apply to every response, including errors and redirects. Referrer policy
  is no-referrer except for interactive selection/review forms: real Chrome
  otherwise sends a null Origin on navigational POST. Strict-origin retains
  the actual CSRF Origin without any path/query in Referer; the terminal
  external 303 returns no-referrer. Null Origin remains forbidden.
  Form submission is same-origin; CSP form-action allows just self and
  the selected verified callback origin because some browsers enforce it
  across the final 303. Exact callback validation is still server-side.
  Protocol response headers are allowlisted (JSON/terminal SSE, known
  challenge/rate/protocol values), never raw upstream cookie, redirect,
  trace, CORS or arbitrary content; canonical resource-token syntax and
  exact JSON media type checked before SDK.
- Next: independently review security, wire actual HTTPS routes only after
  verified protected/local real-session and native PostgreSQL concurrency
  tests. Wire only the composed HTTP boundary, not direct grant/review
  methods. Require actual proxy/app logging exclusions and tested headers.
  Approve dedicated login provisioning and provider-specific
  registration/CIMD/DCR separately.
  Verify real client compatibility, revocation and project draft review
  before any launch.
  Actual issuer metadata only once approved and working. No marketplace
  submissions or external accounts without owner authorization; no fee
  or Pro billing changes. No automatic draft application or export.

## Protected acceptance plan (not yet executed)

The current exact code is a prototype with synthetic fixtures. Repeat
`DRASHX_LOCAL_CHROMIUM_PATH=/absolute/path/to/chromium npm run test:mcp-browser`
for offline real-browser selection/review tests at 320/390/768/1280,
light/dark and RTL stress. All requests are synthetic and DNS blocked.
The real browser exposed the null-Origin behavior with no-referrer;
strict-origin correction preserves exact Origin, no path/query referer,
and verified outgoing registered 303 GET with no Referer, cookie or body.
The synthetic callback request is not a live provider response. Native
PostgreSQL race and actual protected browser QA are still gates, not implied
by local unit/static or offline browser tests. Do not make the PR ready, merge or deploy solely
to trigger CI. Before an authorized isolated protected trial:

1. Verify exact Git tree and existing security CI, including real PG16
   two-session approve/approve and deny/approve rollback, dedicated LOGIN
   membership/SET ROLE, no app/auth table privileges, and database controls
   OFF by default. No service-role credential or provider/billing change.
2. Review actual Next/Vercel route normalization and trusted origin, Node
   runtime, dynamic/no-store responses, middleware exclusions, and metadata
   not exposed until both app and DB controls/approved issuer are verified.
   No public sitemap/index or app-shell analytics. Verify Vercel proxy/CDN,
   observability and app telemetry never retain OAuth query strings, forms,
   cookies, Authorization, callback Location, draft body, DSN or signing key;
   if the platform cannot provide that guarantee, stop before mounting.
3. With a disposable staging client, test real app sign-in and verified
   Auth session, signed-out restart (no next or token in login URL), read-only
   flow with no project lookup, eligible private project selection at
   320/390/768/1280, RTL/long labels, no default choice, keyboard/focus,
   no external requests, no iframe, exact CSP style hash, and cross-origin
   popup navigation/303 to registered callback (including query preservation).
   Test Cancel, revoked session, changed client, stale project/permission,
   duplicate/replayed approval, malformed body, forged origin/host, malicious
   redirect, expired token, no cookies/headers leaked, and actual browser
   cache/history/referrer behavior. Origin/redirect behavior must be proven
   in the real browser; static markup is not enough.
4. Exercise actual client server-to-server PKCE and approved MCP protocol
   versions, discovery and token response, cross-project/source-hash/role
   denials, unverified draft creation and exact idempotency, refresh rotation
   and reuse revocation, owner review/removal, global/per-actor limits and
   source/edition rights. Test session logout and immediate grant revocation.
   No dynamic registration, marketplace submission or automatic manuscript
   changes.
5. Restore controls, settings and exact staging baseline; delete only the
   disposable fixtures and credentials, verify all prespecified row hashes
   and no hosted data exposure; record exact run ID, SHA and cleanup proof.
   Production configuration, actual client registration, activation and
   release remain separate owner-approved scopes. If native/browser/CI proof
   is unavailable, retain draft and no deployment.

### Build isolation while unmounted
Four public PNG card functions have broad filesystem traces. Exclude only unmounted MCP source files from those traces (do not exclude rendering fonts or the reader corpus), and fail the optimized build if MCP source/SDK appears in any application trace, a route is mounted, or private connector identifiers enter a compiled browser or server chunk. Revisit the trace allowlist only for the explicitly reviewed future MCP endpoint.
