# AUS-276: pinned client identity and provider compatibility (isolated 2.0)

Updated Dec 30, 2026. This is a design and local validation checkpoint,
not registration, a live provider connection, or directory readiness.
No provider credentials, developer accounts, third-party submission,
hosted SQL or public endpoints have been created or activated.

## Verified primary documentation

| Client | Current documented path | Gate before launch |
|---|---|---|
| MCP protocol | [2026-07-28 authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization), [client registration](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization/client-registration) prefer Client ID Metadata Documents (CIMD); pre-registration is supported; Dynamic Client Registration (DCR) is deprecated but may remain for legacy compatibility. | Verify exact supported versions, resource/issuer binding, registration method, and real client adoption. |
| ChatGPT | [OpenAI authentication](https://developers.openai.com/plugins/build/auth) supports CIMD with public-client `none` or signed `private_key_jwt`, DCR and predefined clients. Issuer-identification support enables a stable client metadata URL; the management page provides the exact callback. | Pin the reviewed document and exact displayed callback before any connection. Test current actual scopes/refresh and [submission requirements](https://developers.openai.com/plugins/deploy/submission); no provider configuration now. |
| Claude | [Remote custom connectors](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp) supports CIMD, DCR, or explicit OAuth client settings; manual callback is documented. | Verify the exact registration mode and callback in a disposable authorized test. No shared credential. |
| Gemini | [Connected Console](https://developers.google.com/connected-apps/gpc/perform-the-steps) lists CIMD/DCR, while its [OAuth implementation guide](https://developers.google.com/connected-apps/mcp/oauth) emphasizes DCR/manual credentials, alternate nested discovery and a persistent-linking refresh behavior different from DrashX's rotation. [Troubleshooting](https://developers.google.com/connected-apps/gpc/troubleshooting) also refers to six app-specific callbacks. | Treat this as an interoperability hold, not reason to add broad path aliases, wildcard callbacks or nonrotating refresh. The current five-URI registry bound must be explicitly reviewed for six exact callbacks if required. Test actual metadata discovery, client authentication, refresh and unlinking with the authorized test app. |
| Cursor | [Official remote MCP guide](https://cursor.com/guides/coding-agent-mcp) confirms remote OAuth custom connectors and marketplace configuration. | Determine actual CIMD/pre-registration/DCR support with the current client. Grok Bot marketplace/consumer distribution is not independently established; do not claim it is available. |

The [November 2026 IETF CIMD draft -03](https://datatracker.ietf.org/doc/html/draft-ietf-oauth-client-id-metadata-document-03)
is a work in progress. This slice uses its exact URI identity, metadata
validation, public-client method negotiation and credential prohibitions.
Do not assume every client follows the same revision of the draft.

## Local candidate contract

`validatePinnedMcpCimd` is a pure function, not a runtime fetch/registration
endpoint. An explicitly reviewed policy maps exactly one public document
URL to a dedicated internal UUID and fixed display name, exact callback
subset and DrashX scopes. No automatic client insertion or permission
expansion. An allowlisted exact URL is necessary but not sufficient for
network safety; this implementation does not dereference it.

- Only canonical DNS-style HTTPS URLs with non-root path, no query,
  fragment, credentials, nondefault port, own issuer/resource host, IP
  literal or local-network names. Callback and unused public-JWKS URL
  validation is limited to canonical DNS-style HTTPS/default-port URLs too. No normalization-based matching or wildcard.
- Trusted transport snapshot must show the same request and response URL,
  status 200, JSON type, fatal UTF-8, at most 5 KiB, and bounded duplicate-
  free JSON object/arrays (including escaped-equivalent key duplicates).
- Exact document `client_id`; wrong explicit identity distinguishes
  terminal mismatch from malformed/transient data. Exact reviewed label,
  local callback subset, all approved callback URIs present, no new
  authorized callbacks/scopes inferred from metadata. Local public HTTPS
  web-client authorization-code scope only; no implicit/client credentials.
- Public token exchange method `none`; when both method fields are present,
  the legacy singular preference must belong to the supported plural set.
  This supports the documented migration where a client allows `none`
  but prefers `private_key_jwt`. Reject symmetric-secret methods, shared
  secrets, private key fields, simultaneous inline/URI JWKS and unimplemented
  software statements. Do not fetch or render the document's JWKS, logos,
  website, policies or other referenced URLs. Unknown properties are never
  merged into configuration or returned.
- Cache freshness bounded to one hour, max-age/age and private/no-cache/
  no-store respected conservatively, malformed/expired/error snapshots
  cannot establish a candidate. A just-fetched noncacheable response is
  eligible for one validation only; caller must not store/reuse it. No
  stale-on-error grant expansion. Return only frozen narrow policy
  projection, public identity hostname, declared refresh support and
  document SHA-256/freshness, not the raw document.

The unmounted `resolvePinnedMcpCimd` transport now selects the exact
operator policy before DNS, copies the policy, refuses any unsafe or
malformed address in a capped answer set, chooses one public IPv4 or
IPv6 address and pins it to a fresh Node HTTPS socket. TLS SNI, Host and
certificate identity remain the original pinned hostname (TLS 1.2+);
no redirect, shared agent, selected proxy, credentials, cookies or other
provider URL is fetched. Absolute DNS+HTTP deadline of at most 3 seconds,
uncompressed body capped at 5 KiB, no retry or raw error propagation.
Synthetic injected DNS/request tests cover both IP families, mixed/private
answers, exact target, malformed response, timeout and terminal mismatch.
The real outbound transport has not been invoked against a provider and
requires separately approved network/transport proof.

The isolated DB registry now reserves a unique nullable external document
identity (null = static UUID client) and rejects identity reassignment.
A URL row requires a pinned reviewed document SHA-256 and a separate
default-off CIMD database control. Registry rows stay empty. The
unmounted executor RPCs bind both external identity and document digest
to the internal UUID; a UUID-only alias cannot register, exchange or
rotate a URL client. Production composition remains static-only. A private, DB-generated CIMD
epoch changes when the CIMD or global enable switch or resource URL changes.
Old external consent receipts, codes and grants cannot resume after restart;
new explicit consent is required. Static client grants retain their existing
semantics. Request-local resolution remains required before enabling real
clients. Per-client
read/commentary/translation flags default false; enabled static rows
require at least one scope. A fresh DB-generated policy version is
snapshotted at receipt registration and grant issuance. Any change to
label, callbacks, scope bits, reviewed document digest, or enabled state invalidates old receipts,
codes, refresh/access tokens and draft retries, even if the policy is
later restored. Re-consent is required; owner grant summaries expose
`clientPolicyCurrent` (not a substitute for current membership, legal,
expiry or revocation checks). Token issuance locks the current policy
row; no API role can directly read or modify the registry. Retire real
registrations in place. Native concurrent behavior remains a release gate.

The unmounted `reviewedMcpCimdRegistryEntry` bridge requires a reviewed exact
document hash, explicit rotating-refresh support and a cacheable fresh
projection; non-cacheable metadata is held until a dedicated per-request
resolver exists. The parser separates raw external ID from internal UUID,
rejects duplicate maps and UUID aliases, revalidates signed request identity,
label, digest and freshness, caps consent/selection lifetime to metadata
freshness, passes both bindings to the executor, and displays the reviewed
client hostname. Any byte change is a conservative operator review hold,
not automatic registry mutation. The transport is not connected to the
production composition; no route handles actual metadata clients.

The synthetic-only request registry now resolves one exact reviewed URL
per request, through an explicitly injected transport with no default network
implementation. Local policy is preflight only: authorize validates the
callback/scope/PKCE shape and verified session, selection/consent validates
the original session-bound domain-separated HMAC and expiry, and token
exchange/rotation validates the bounded form, audience and opaque/PKCE
syntax before any transport. Each endpoint reserves its existing budget
first. Only the selected client remains in the resulting per-request registry.
A fresh matching digest is required after transport; a cached,
expired, noncacheable, changed or unavailable response is refused without
fallback, automatic policy mutation or issuance. Interactive handlers
recheck session and intent at the point of use. The production bindings
still explicitly refuse URL registry entries and never supply the resolver.
The unmounted, synthetic-only HTTP composition creates a new callback
guard inside every HTTP invocation (no global selection or mutable
config). The verified handler binds only its exact registered URI, state
and fixed issuer. The terminal 303 is rebuilt and compared byte-for-byte;
other registered paths, reordered/injected query parameters or wrong
state/issuer fail closed. The HTML CSP permits only the selected callback
origin plus self, with no actual provider mount. Concurrent synthetic
clients with different hosts, escaped callback queries, denial/approval
and one-use receipt tests pass. Native concurrency and real provider
behavior remain separate. Noncacheable metadata remains held.

No current mounted OAuth runtime consumes this candidate or advertises
`client_id_metadata_document_supported`. Before enabling:

1. Independently review and prove the fixed-endpoint HTTPS adapter on actual
   authorized provider DNS/TLS with the documented no-redirect, size,
   deadline, public-IP and certificate constraints, including proxy and
   rebinding defense in the target runtime. The synthetic tests do not
   establish actual network behavior. No operator account needed for the
   pure parser and mock transport; no actual provider requests in this scope.
2. Bind the immutable external document URL to its own internal UUID and
   database client policy, exact callback and all allowed scope bits.
   Never let a client present a UUID alias for a CIMD URL, reuse an internal
   UUID across two provider identities or accept a document/label change as
   a grant to a new client. Recheck freshness, metadata identity and current
   controls on authorization, consent and token exchange/rotation. Show the
   exact reviewed label and verified client hostname, not untrusted links.
   Design explicit re-consent/revocation on material metadata change, and
   distinguish terminal `client_id` mismatch from transient fetch failure
   before handling outstanding grants. No hosted effect in this slice.
3. Keep metadata advertisement and external registration OFF until real
   provider end-to-end acceptance, native DB concurrency, actual protected
   privacy/header/logging proof, cleanup and owner-approved activation.
   If any provider requires a conflicting flow, keep that provider held
   rather than weakening public-client PKCE, refresh reuse protection,
   exact callback/purpose scope, or user privacy.
