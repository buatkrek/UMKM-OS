# SECURITY GUIDE

**Audience:** developers and operators. Details: `docs/SECURITY/`.

## Authentication

- Register: name, Indonesian phone (`08…` / `+62…`), PIN 4–6 digits.
- PIN stored as `scrypt$<salt>$<hash>` (`lib/crypto.js`). Never log or return it.
- Login returns a random 32-byte token (base64url). The server stores only SHA-256(token) in `sessions`, with expiry (30 days) and `revoked_at`.
- Every authenticated request checks token, expiry, revocation, and user status; the session carries `business_id` and `role`.
- Logout sets `revoked_at`. Changing PIN revokes all other sessions for that user.

## Authorization

- Roles: `owner` (everything), `cashier` (sales, expenses, purchases, closing preview/close, product list, sales list).
- Owner-only: business settings, members, catalog writes, recipes, opname, waste, voids, reports, insights, Copilot, simulator, feedback.
- Route option `{ roles: ["owner"] }` enforces it in `http.js` after authentication. Never rely on the client hiding buttons.
- Business isolation: `requireBusiness(session)` returns `session.business_id`. Every query includes `business_id = ?`. IDs from the request are only used together with that business id.

## Secrets

- v0.1 needs no secret keys. If providers are added: env vars or a secret manager, never Git. `.env` ignored, `.env.example` has placeholders.
- If a key leaks into Git history: rotate it first, tell the owner, and do not rewrite history without approval.

## HTTPS and deployment

- Local dev is HTTP. Production must use HTTPS at a reverse proxy or platform with HSTS and HTTP→HTTPS redirect. Never expose port 3000 directly on the public internet.
- When behind a proxy, fix client-IP handling before relying on rate limits.

## Database

- Parameterized statements only. Never build SQL with string concatenation.
- File permissions 600, directory 700, non-root process user.
- Backups before migrations; migrations run in transactions; never delete financial rows.
- At-rest encryption is NOT configured yet.

## Client protection

- `app.js` escapes all dynamic content (`esc()`).
- CSP: `default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'`.
- Token is in `localStorage`. On shared devices: log out. Native app phase should use secure storage.

## Protecting user data

- Collect only what a feature needs.
- No third-party calls, no analytics, no cross-business access.
- Never send raw customer data to an AI or OCR provider without consent and a documented data processing agreement.

## Backups

See `SECURITY/BACKUP_AND_RECOVERY.md`. Manual, timestamped, verified, never overwritten.

## Suspected breach

See `SECURITY/INCIDENT_RESPONSE.md`: stop harm, preserve evidence, revoke all sessions (`UPDATE sessions SET revoked_at = ...`), rotate secrets, investigate `audit_logs`, notify the owner, record the lesson.

## Rules developers must not break

1. Never take `business_id` from the request body for access control.
2. Never add a route without deciding its role requirement.
3. Never return stack traces or SQL to clients.
4. Never commit `.env`, `*.db`, backups, or keys.
5. Never delete or rewrite financial records; use void/reversal.
6. Never use `git reset --hard`, `git clean -fd`, or force push (see FILE_SAFETY_POLICY.md).
