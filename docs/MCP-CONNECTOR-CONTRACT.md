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
- `mcp_authorize_code` is signed-in consent core; future web consent page/POST
  must verify existing DrashX session, same-origin/CSRF and a one-use
  server-protected intent, display exact registered client and selected
  project/scopes, explicit consent; generate code, store hash and safely
  echo exact state to registered URI. Never trust a body-supplied actor,
  redirect, resource, verifier hash or consent flag alone. Denied/invalid
  client callback must not redirect. Service-only `mcp_exchange_code` and
  `mcp_rotate_refresh` require exact client/resource, actual verifier
  S256 calculated on server, single-use code/refresh under row locks,
  reuse revokes grant, current scope contraction, short token lifetimes
  and bounded refresh issuance. No plaintext token in DB/API dumps.
- `mcp_rate_scope` atomic global120/min and current actor30/min, unknown
  tokens count globally only, one-hour rolling operational counters, no
  raw query, token hash, IP, or analytics content. `mcp_store_draft`
  service-only revalidates token and actual authority within transaction.
  `my_mcp_grants`, `revoke_my_mcp_grant`, `my_mcp_drafts`, `remove_my_mcp_draft`
  signed-in own-only access independent of feature toggle. No public
  registration or token endpoint is implemented or exposed.
- Next: independently review security, implement actual consent + signed
  one-use intent, authorization/token/discovery/protected resource metadata
  routes with bounded form parsing, global OAuth endpoint rate limits,
  CSRF, redirect safety, no logs/raw secrets, dedicated token exchange,
  provider-specific verified redirect registration/CIMD/DCR if approved,
  and explicit per-project management/review UI. Test replay/concurrency
  and real end-to-end OAuth for each target client before any launch.
  Actual issuer metadata only once approved and working. No marketplace
  submissions or external accounts without owner authorization; no fee
  or Pro billing changes. No automatic draft application or export.
