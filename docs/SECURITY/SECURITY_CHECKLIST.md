# SECURITY CHECKLIST

**Status:** v0.1 review, 2026-12-15. `[x]` done and verified, `[ ]` not done.

## Authentication

- [x] PIN hashed with scrypt + salt (verified in `hpp.test.js` / crypto test)
- [x] Session token random (32 bytes), only hash stored
- [x] Token expiry (30 days) checked on every request
- [x] Logout and PIN change revoke sessions (tested for logout)
- [x] Login and register rate limits
- [ ] Account lockout after repeated failures
- [ ] Phone OTP / recovery flow (needs SMS provider)
- [ ] Device list and remote revoke UI

## Authorization

- [x] Role check on owner-only routes
- [x] Business isolation by session `business_id` (tested cross-business)
- [x] No trust in client-supplied business id for access
- [x] Cashier blocked from reports, insights, product edits, voids, members (tested)
- [ ] Server-side test suite in CI (tests exist, CI not configured)

## API

- [x] Body size limit 100 KB
- [x] JSON shape validation and field validation
- [x] Parameterized SQL
- [x] Generic auth errors; no stack traces to clients
- [x] Security headers incl. CSP, frame deny, nosniff, no-referrer
- [x] No CORS wildcard (same-origin only)
- [ ] Trusted proxy handling for client IP
- [ ] HTTPS enforcement in production (deployment not done)
- [ ] Structured request logging without sensitive data

## Secrets

- [x] No secrets in source or Git (checked; app needs none)
- [x] `.env` ignored; `.env.example` has placeholders
- [ ] Secret scanning in CI

## Data

- [x] Append-only financial ledger; no delete endpoints
- [x] Closed-day lock tested
- [x] Audit log for login, logout, void, closing, stock, price changes, staff add, Copilot ask
- [x] Idempotent sale creation tested (no double stock)
- [ ] Database file encryption at rest
- [ ] Automated backups + restore drill
- [ ] Retention / deletion procedure (documented manually)

## Client

- [x] All dynamic text escaped
- [x] CSP blocks inline and remote scripts
- [ ] Token in HttpOnly cookie or secure storage (currently localStorage)
- [ ] Content Security Policy report-only check on real devices

## Before public launch

- [ ] HTTPS + HSTS + reverse proxy
- [ ] Privacy notice and consent (UU PDP review)
- [ ] Penetration test or external review
- [ ] Backup automation and alerting
- [ ] Incident contacts and runbook rehearsal
