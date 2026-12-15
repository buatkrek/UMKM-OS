# THREAT MODEL

**Status:** v0.1. Method: simple STRIDE-style listing by asset and attacker.

## Assets

1. Business financial data (sales, expenses, profit, HPP, recipes).
2. Account credentials (PIN hashes, session tokens).
3. Audit logs.
4. Server database file and environment.
5. Money: what owners see and decide on (wrong numbers are a business risk).

## Threats and controls

| # | Threat | Who | Control now | Gap |
|---|---|---|---|---|
| T1 | Access another business's data by changing an ID | Any logged-in user | Ownership check `id + business_id` on every read/write; tested | None known |
| T2 | Cashier reads profit reports or edits prices | Staff | Role checks on reports, insights, catalog writes, voids, members; tested | Cashier can see `/v1/sales` list (intended) |
| T3 | PIN guessing / credential stuffing | External | scrypt, rate limit 15 / 5 min, generic error | No lockout, no OTP, IP may be localhost in dev |
| T4 | Token theft from browser | XSS, shared device | CSP, escaping, no third-party scripts, logout revokes | localStorage; no device list / remote revoke UI |
| T5 | SQL injection | External | Parameterized queries only | — |
| T6 | XSS via product names, notes | Any user | `esc()` for all interpolated data; CSP blocks inline/remote scripts | Inline style attributes only |
| T7 | CSRF | External | Bearer token in header, not cookie | — |
| T8 | Forged or modified money records | Staff/owner | Append-only ledger, snapshots, audit log, closed-day lock, void needs reason | Owner can void their own sale; audit keeps record |
| T9 | Double-submit creates duplicate sale | Network retry | `client_id` idempotency; unique stock movement index | — |
| T10 | Oversized or malformed body | External | 100 KB limit; JSON parse validation | No schema depth limit (JSON.parse depth) |
| T11 | Secret leak in Git | Developer | `.gitignore` excludes `.env`, DB files; no secrets in code | No secret scanner in CI |
| T12 | Database file read from disk | Host access | OS permissions | Not encrypted at rest |
| T13 | Traffic interception | Network | HTTPS in production (not configured here) | Local dev is HTTP |
| T14 | Accusatory or wrong alert harms staff trust | Product behavior | Neutral wording, facts only, no names | Insights cannot be corrected, only dismissed |
| T15 | Data loss | Disk failure, mistake | Backups documented, migration rollback on failure | No automated schedule |

## Out of scope for v0.1

Payments, QRIS live, file uploads, external AI/OCR providers, multi-tenant admin tools, physical device theft (native app phase).
