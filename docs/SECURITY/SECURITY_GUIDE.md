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
