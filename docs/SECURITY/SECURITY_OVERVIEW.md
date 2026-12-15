# SECURITY OVERVIEW

**Status:** v0.1, reviewed 2026-12-15. Summary of what exists, what is weak, and what remains.

## Controls in place

| Area | Control | Where |
|---|---|---|
| PIN storage | scrypt hash with random 16-byte salt; constant-time compare | `src/lib/crypto.js` |
| Sessions | 32-byte random token; only SHA-256 hash stored; 30-day expiry; revoke on logout and PIN change | `http.js`, `modules/auth.js` |
| Login abuse | Rate limit 15 attempts / 5 min per IP+path; register 10 / 10 min | `http.js` |
| Authorization | Role check per route (`owner`, `cashier`); denied by default for authenticated routes | route options |
| Tenant isolation | Business id always from the session; every query filters by `business_id`; ID from body is never trusted | modules |
| Input validation | Type, length, range, date, phone, enum checks; unknown fields ignored | `lib/validate.js`, modules |
| SQL injection | Prepared statements with bound parameters only | all modules |
| XSS | Dynamic HTML escaped in client; CSP `script-src 'self'` | `public/app.js`, `http.js` |
| Clickjacking / sniffing | `X-Frame-Options: DENY`, `nosniff`, `Referrer-Policy: no-referrer` | `http.js` |
| Request size | JSON body limited to 100 KB (413) | `http.js` |
| Error messages | Safe public messages; stack traces only on server stderr | `http.js` |
| Audit trail | Append-only `audit_logs` on sensitive actions | `db.js` |
| Data integrity | DB constraints, unique indexes, transactions; closed-day lock; no deletes of financial rows | `migrations.js`, modules |
| Privacy | No third-party calls; no analytics; no data leaves the server | whole app |

## Weaknesses and limits (must be known)

1. **HTTP in local dev.** Production must sit behind HTTPS (reverse proxy / platform TLS).
2. **SQLite file is not encrypted.** Protect with OS permissions and disk encryption. Not yet configured.
3. **Tokens in browser `localStorage`.** XSS would expose them; CSP and escaping reduce the risk. No HttpOnly cookie option yet.
4. **4–6 digit PIN.** Without SMS OTP, a stolen phone number + weak PIN is the main account risk. Rate limit helps; no account lockout.
5. **In-memory rate limits.** Reset on restart; not shared across instances.
6. **No email/SMS recovery.** PIN change needs the old PIN.
7. **Rate limit keyed on socket IP.** Behind a proxy every client may share one IP unless `X-Forwarded-For` is handled (not yet).
8. **No security headers on CSV?** Headers are added to all responses via `sendText`/`sendJson`.
9. **No penetration test, no dependency scanner needed (zero deps).**
10. **Backups manual.**

## Reporting

Report suspected issues to the repo owner. Do not open a public issue with exploit details.
