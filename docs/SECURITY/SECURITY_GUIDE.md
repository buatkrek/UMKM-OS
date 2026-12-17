# SECURITY GUIDE — UMKM OS v0.2.1

Operational security guide for developers. Wider background and threat model: [../SECURITY_GUIDE.md](../SECURITY_GUIDE.md), [SECURITY_OVERVIEW.md](SECURITY_OVERVIEW.md), [THREAT_MODEL.md](THREAT_MODEL.md), [FILE_SAFETY_POLICY.md](FILE_SAFETY_POLICY.md).

## Authentication and sessions

- Login: phone + PIN (4–6 digits), hashed with scrypt (`lib/crypto.js`); PIN hashes never leave the server.
- Tokens: random opaque bearer tokens; only the SHA-256 hash is stored in `sessions`; expiry from `SESSION_TTL_HOURS` (default 720 h).
- Logout revokes the current session row. Revoke-others and change-PIN revoke all other sessions; change-PIN keeps the current session.
- Changing PIN requires the old PIN; a wrong old PIN returns 401 and the client shows an inline error **without** logging the user out (fixed in session 5 in `frontend/src/services/api.js`).
- Rate limits (in memory): login 15 per 5 min, register 10 per 10 min, per socket IP.
- Known limit: behind a reverse proxy the socket IP may be shared; configure the proxy to pass the real client and adjust the limiter before production.

## Authorization

- Every `/v1` route except register, login, and `/v1/health` requires a bearer token.
- Role checks: owner-only for reports, analytics, insights, Copilot, simulator, voids, product/ingredient/recipe edits, archive, opname, waste, business preference updates, member list/add, feedback.
- Cashier: sales, expenses, purchases, closing, own profile/settings, and session controls.
- Every query that touches business data filters by `business_id` (or outlet owned by the business). Isolation tests cover two owners and cashier/owner boundaries.
- Verified in session 5: cashier blocked from opname, waste, expense void (403); cashier can record purchases; cashier theme changes do not affect the owner.

## Client-side safety

- No third-party scripts, fonts, images, or analytics. CSP restricts sources to `'self'`; static files add security headers from `middleware/security.js`.
- All dynamic HTML passes through `esc()` before insertion; insight/card text is escaped, not injected as HTML.
- No secrets in the repository. Frontend assets are original files under `frontend/assets/` (see its README and `scripts/make-icons.py`).
- On logout or 401 session expiry the client clears the token, profile, settings, cart, reports, and all loaded account lists (`clearSession()` + `resetSessionState()`).
- Known limit: the session token is kept in `localStorage` (`umkm_token`) and a small preference cache in `umkm_prefs_v1` (theme, language, formats, currency — no personal data). XSS would expose the token; the CSP and strict escaping are the main controls.
- The preference cache is not cleared on logout so the sign-in screen keeps the chosen theme/language; `/v1/auth/me` overwrites it after sign-in, so one account's settings never apply to another account after login.

## Data handling

- PIN change, profile update, settings update, business update, session revoke, login/logout, voids, waste, opname, expense changes, and Copilot questions write audit entries.
- Request bodies and tokens are never logged; errors log stack traces only.
- Email is optional and unverified; it is unique where present and exposed only to the owner account itself (never to other businesses).
- Do not reset or delete the production/development database during maintenance; take a backup first (`scripts/backup.sh`). Migration v2 is additive.

## Session-5 checks performed

| Check | Result |
|---|---|
| Wrong old PIN does not end the session | Pass (browser + `settings.test.js`) |
| Change PIN revokes other sessions, current stays valid | Pass (browser + test) |
| Revoke-others leaves only current session | Pass (2 → 1 in browser) |
| Cashier forbidden from business edit, opname, waste, expense void | Pass (403, tests) |
| Profile response contains no PIN/token hashes | Pass (`settings.test.js`) |
| Session list contains no tokens | Pass (`settings.test.js`) |
| Cross-user settings isolation | Pass (`settings.test.js`) |
| No secrets added in session 5 | Reviewed diff: only source, SVG/PNG assets, tests, docs |

## Open items before production

- HTTPS termination and secure headers at the proxy (`docs/DEPLOYMENT_GUIDE.md`).
- Durable rate limiting with real client IPs.
- Error-message localization via codes (currently Indonesian only).
- Automated backup schedule, monitoring, and a secret-scanning check in CI.
- Optional: email verification, account deletion/data export for privacy requests.

## Session 6 security additions (v0.3.0)

### Google OAuth 2.0 / OIDC

| Control | Implementation |
|---|---|
| Client secret stays on the backend | Token exchange is server-side (`services/googleAuth.js`); the frontend only sees `/v1/auth/config` booleans |
| CSRF / state protection | Random 256-bit state; SHA-256 hash stored in `oauth_states` with mode, user, 10-minute TTL; raw state in an `HttpOnly; SameSite=Lax; Path=/v1/auth/google` cookie (`Secure` when `X-Forwarded-Proto: https`); callback requires row + cookie match (constant-time), state row deleted on first read, expiry checked |
| Token verification | ID token must be RS256, verified with the Google JWKS key for the token's `kid` (cache per `Cache-Control: max-age`, clamped 300–3600 s, refresh once on unknown `kid`), signature checked, `iss` in {`https://accounts.google.com`, `accounts.google.com`}, `aud` = client ID, `exp` in the future, `iat` not in the future (60 s skew), non-empty `sub` |
| No token in URL | Callback redirects with a one-time 2-minute code (`oauth_codes`, hashed); the SPA exchanges it for the session; the code is deleted on first use or when expired; the session itself is checked (not revoked, not expired) before returning the token |
| No automatic merge | A Google login never attaches to an existing account by email; it returns `account_exists`. Linking requires an authenticated session; the target user id comes from the state row, never from the request body |
| Duplicate accounts | Unique partial index on `users.google_sub`; `google_in_use` and `link_conflict` errors; a new Google user needs `email_verified === true` |
| Google-only accounts | Synthetic phone `google:<sub>`, unusable PIN hash `!google:<random>`; unlink returns 409 until a real phone + PIN exists |
| Sessions / logout | Normal session model unchanged; Google tokens are not stored; logout and revoke-others still work; the exchange endpoint's 401 is treated as a credential error on the client |
| Disabled configuration | With empty `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`, Google is disabled: the button is hidden and every Google endpoint fails cleanly; no fake login |
| Audit | `login` (method google), `auth.google_link`, `auth.google_unlink` |

### Demo environment isolation

- Demo data lives in one business with `is_demo = 1` and fixed id `demo-biz`; every query is scoped by the session's `business_id`, so demo and real users cannot read each other's data (tested).
- `POST /v1/demo/reset`: owner role + `businesses.is_demo = 1`; deletes only demo child rows (guarded by the demo business id and demo phone checks), keeps the demo user/sessions, never touches non-demo rows, never resets the SQLite file; writes `demo.reset` to the audit log.
- `POST /v1/auth/demo` is rate limited (20 per 5 minutes).

### Audit log, RBAC, backups

- Audit log API is owner-only and read-only (no update/delete routes); history carries actor, business, action, entity, timestamp, detail (before/after, reasons), IP.
- Sensitive operations are enforced by the backend role table (export, audit log, closing, void, expense void, product/ingredient writes, opname/waste, staff, settings, business); cashiers still can record sales, purchases, and expenses/create and list.
- Backup/restore are operator shell scripts with validation, checksum, confirmation, pre-restore safety backup, and an append-only history log. There is no HTTP restore endpoint, so no user can restore another business's data. Restrict server shell access.

### Session 6 checks

| Check | Result |
|---|---|
| Google routes with disabled config return clean errors; button hidden | Pass (`googleAuth.test.js`, browser with real server config) |
| State mismatch, replay, expired state, cancelled, unverified email, bad token, expired token rejected | Pass (`googleAuth.test.js`) |
| RS256 signature, JWKS cache/rotation, issuer, audience, expiry verified with real keys | Pass (`googleAuth.test.js`) |
| No auto-merge by email; link only from signed-in session; `google_in_use` / `link_conflict`; Google-only unlink 409 | Pass (`googleAuth.test.js`) |
| Cross-business isolation for analytics, export workbook, Copilot, audit log, demo reset | Pass (`export.test.js`, `demo.test.js`, `maturity.test.js`) |
| Cashier blocked from export, report, audit log, demo reset, void, opname, waste, settings | Pass (`maturity.test.js`, `export.test.js`) |
| No secrets committed; `.env.example` has placeholders only | Reviewed diff |
| Live Google OAuth round-trip | NOT TESTED — needs Google Cloud credentials |
