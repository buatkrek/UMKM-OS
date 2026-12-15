# SECURITY GUIDE

**Audience:** developers and operators. Details and policies: `docs/SECURITY/` (overview, threat model, privacy, incident response, backup, file safety).

**Applies to:** v0.2 (`backend/` + `frontend/`).

## Authentication

- Register: name, Indonesian phone (`08…` / `+62…`), PIN 4–6 digits.
- PIN stored as `scrypt$<salt>$<hash>` (`backend/src/lib/crypto.js`). Never log or return it.
- Login returns a random 32-byte token (base64url). The server stores only SHA-256(token) in `sessions`, with expiry (`SESSION_TTL_HOURS`, default 720 hours / 30 days) and `revoked_at`.
- Every authenticated request checks token, expiry, revocation, and user status; the session carries `business_id` and `role`.
- Logout sets `revoked_at` on the current session.
- Changing PIN (`POST /v1/auth/change-pin`) verifies the old PIN, revokes all other sessions of the user, keeps the current session, and writes audit `pin.change`.
- `GET /v1/auth/sessions` lists the user's own sessions only (`current` and `active` flags, no token hashes). `POST /v1/auth/sessions/revoke-others` revokes all sessions except the caller's.
- Session listing, revocation, profile and settings endpoints are scoped to `session.user_id`; one user's settings never affect another user.

## Authorization

- Roles: `owner` (everything), `cashier` (sales, expenses, purchases, closing preview/close, product list, sales list).
- Owner-only: business settings (`PATCH /v1/business`), members, catalog writes, recipes, opname, waste, voids, reports, CSV export, insights, Copilot, simulator, analytics (`GET /v1/analytics/report`, `GET /v1/analytics/summary`), feedback.
- Any signed-in user: profile (`GET/PATCH /v1/profile`), settings (`GET/PATCH /v1/settings`, own preferences only), sessions, logout, change PIN.
- Route option `{ roles: ["owner"] }` enforces it in `backend/src/http.js` after authentication. Never rely on the client hiding buttons or on the client-side role check in `main.js` / `analytics.js`.
- Business isolation: `requireBusiness(session)` returns `session.business_id`. Every business query includes `business_id = ?`. IDs from the request are only used together with that business id.
- Email changes are validated and unique; a taken email returns 409 without revealing other account details.

## Input validation and errors

- All request bodies and query strings are validated with `backend/src/lib/validate.js` and module-level checks (`enumm` for theme, language, date format, number format, default period, avatar, currency, period, comparison).
- Unknown keys in `PATCH /v1/settings` are rejected with 400 instead of being ignored.
- SQL is parameterized only; repositories never build SQL with string concatenation.
- Error responses are `{ error: { code, message } }` with no stack traces or SQL. Messages are user-facing Indonesian; codes are stable.
- Request body limit: `MAX_BODY_BYTES` (default 100 KB).
- Rate limits on login/register are in memory, keyed by socket IP.

## Secrets

- v0.2 needs no secret keys. If providers are added: env vars or a secret manager, never Git. `.env` is ignored; `.env.example` has placeholders only.
- If a key leaks into Git history: rotate it first, tell the owner, and do not rewrite history without approval.

## HTTPS and deployment

- Local dev is HTTP. Production must use HTTPS at a reverse proxy or platform with HSTS and HTTP→HTTPS redirect. Never expose port 3000 directly on the public internet.
- When behind a proxy, fix client-IP handling before relying on rate limits (rate limit currently uses socket IP).
- `SERVE_FRONTEND=0` disables static serving when a reverse proxy serves `frontend/` itself; the API only accepts requests from the proxy/client.

## Database

- Parameterized statements only.
- File permissions 600, directory 700, non-root process user.
- Backups before migrations; migrations run in transactions and are additive only; never delete financial rows.
- At-rest encryption is NOT configured yet.
- Preferences and profile updates are audited (`settings.update`, `profile.update`, `session.revoke_others`) with before/after values, scoped to the business.

## Client protection

- Frontend (`frontend/src/components/ui.js` `esc()`) escapes all dynamic content inserted into HTML.
- CSP and headers (`backend/src/middleware/security.js`): `default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`, plus `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`. No inline scripts, no external fonts/CDNs, no third-party requests.
- Icons are inline SVG; charts are CSS bars — nothing is loaded from third parties.
- Session token is in `localStorage` (key `umkm_token`). On shared devices: log out. Native app phase should use secure storage.
- Preference cache in `localStorage` (`umkm_prefs_v1`) holds only theme/language/formats and currency, never secrets. Server values overwrite the cache after sign-in.
- Sensitive actions (logout, change PIN, revoke other sessions) ask for confirmation.
- `window.confirm` is used for confirmation dialogs; no HTML is injected into dialogs.

## Protecting user data

- Collect only what a feature needs. Email is optional and not verified yet.
- No third-party calls, no analytics, no cross-business access.
- Avatar is one of six presets; no image upload is accepted, so no file-upload attack surface.
- Never send raw customer data to an AI or OCR provider without consent and a documented data processing agreement.
- Copilot and insights are rule-based; data stays on the server.

## Backups

See `SECURITY/BACKUP_AND_RECOVERY.md`. Manual, timestamped, verified, never overwritten. From the repo root: `bash scripts/backup.sh` (backs up `backend/data/umkm-os.db`).

## Suspected breach

See `SECURITY/INCIDENT_RESPONSE.md`: stop harm, preserve evidence, revoke all sessions (`UPDATE sessions SET revoked_at = ... WHERE user_id = ...` or `POST /v1/auth/sessions/revoke-others` per user), rotate secrets, investigate `audit_logs`, notify the owner, record the lesson.

## Rules developers must not break

1. Never take `business_id` from the request body for access control.
2. Never add a route without deciding its role requirement.
3. Never return stack traces or SQL to clients.
4. Never commit `.env`, `*.db`, backups, or keys.
5. Never delete or rewrite financial records; use void/reversal.
6. Never edit an applied migration; add a new one.
7. Never use `git reset --hard`, `git clean -fd`, or force push (see FILE_SAFETY_POLICY.md).
8. Never log or return PINs, PIN hashes, or session tokens.
