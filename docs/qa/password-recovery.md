# Password recovery (#277)

The Forgot password? link is enabled only on a fenced, explicitly configured deployment. No auth cookie or signup/session logic is shared with recovery. The token is delivered as a fragment, stripped before entry, never included in a request URL; the dedicated POST checks a valid repeated password before verifying a recovery-only token with a fresh in-memory publishable-key client. Provider failure, throttled and unknown email requests respond identically. The reset revokes refresh sessions for the recovered account (access tokens already issued can remain valid until their expiry); a separately signed-in browser account's cookie is not changed.

## Gate before activation (staging first)

1. Verify the project's existing email service, Auth URL configuration, rate limits and recovery OTP expiry. Confirm a synthetic email inbox only; never test on a production customer. Expiry is shared across email OTP types: review impact on signup/invitation before changing.
2. Update **only** the Reset password (recovery) email template in the dedicated staging project, not the signup confirmation template. Example link, replacing the existing consuming confirmation link:

   `<a href="{{ .RedirectTo }}#token_hash={{ .TokenHash }}">Reset password</a>`

   The application passes one fixed callback, not a user-provided URL. The redirect allowlist must include exactly the approved staging origin + /auth/recovery/reset, and production origin + that path only after staging approval. Keep recovery link on this first-party site; disable SMTP link rewriting/tracking (test the received URL preserves the fragment).
3. Enable deployment-scoped server variables: DRASHX_PASSWORD_RECOVERY_ENABLED=1, DRASHX_PASSWORD_RECOVERY_ORIGIN (exact approved first-party origin), DRASHX_PASSWORD_RECOVERY_SUPABASE_URL (the exact dedicated database). For staging use the dedicated protected Preview alias or exact host; production must be https://www.drashx.com and its production project/database. No additional secret or elevated/service key. Local fixture exception is loopback-only and never hosted.
4. In a real synthetic staging inbox verify valid link delivery, expiration, scanner GET/repeated open without consumption, mismatch/weak password, successful reset with provider-confirmed new-password login, old password refused, token replay refused, global refresh-session revocation behavior and another account's browser cookie unaffected. Check phone and desktop, production flag still OFF. No auth token/addresses in analytics/logs/URLs; confirm headers and no third-party link rewriting.
5. Only after protected QA, verify the production settings/template exactly the same design and activate under approved release scope. No production customer mail test. To pause, disable app flag; existing email links become unavailable and login stays functional.

Local regression commands: node --import tsx scripts/verify-password-recovery.ts; node --import tsx scripts/verify-login-a11y.ts; npm run build; node scripts/verify-password-recovery-browser.mjs (local synthetic provider only).
