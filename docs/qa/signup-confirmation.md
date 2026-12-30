# Signup confirmation · AUS-293

Use the Supabase **Confirm signup** email template only. Save the old template for rollback. After the callback is deployed to protected staging, verify the Site URL is the exact trusted app origin without a trailing slash and the signup and resend callback origins match it. Keep redirect allowlists narrow. Replace the confirmation anchor in that template with

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&amp;type=email&amp;redirect_to={{ .RedirectTo | urlquery }}">Confirm email</a>
```

The token goes to the configured app origin. The app reads the passage from the nested callback URL after checking origin and path. Verify template rendering and URL encoding with synthetic data before activation. Do not put tokens in logs, screenshots, analytics or tickets. Keep link tracking off. Check that the email OTP lifetime covers the delayed test. A consumed or expired token cannot be reused. Keep recovery and social templates unchanged.

## Protected checks

- Start at a passage with a query and verse anchor. Before confirmation, submit correct credentials and check for explicit confirmation guidance. Expand Resend confirmation email, verify the address and request once. Wrong credentials should remain generic.
- With a fresh signup, wait at least ten minutes before opening the original message in a different browser. Verify session, legal gate and exact passage. Separately test the newest resent link. Check replay, invalid links and a previously issued code link. A failed exchange must offer manual login without claiming confirmation.
- At 390 and 1280 px, verify keyboard focus, announced status, no overflow and resend cooldown. Record SHA, run ID and cleanup proof. Production template changes require separate release coordination.
