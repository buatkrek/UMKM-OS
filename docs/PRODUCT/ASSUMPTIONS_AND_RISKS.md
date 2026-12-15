# ASSUMPTIONS AND RISKS

**Status:** Phase A. Verify assumptions in Phase 1. [A] = assumption.

## Assumptions

| # | Assumption | Risk if wrong | How to test |
|---|---|---|---|
| A1 | Owners rank profit clarity (P1) or stock waste (P3) in their top 3 pains | Product solves a low-priority problem | Interviews, 30 owners |
| A2 | Owners will enter ingredients and a recipe once | HPP feature stays unused | Interview + prototype tasks K2 |
| A3 | Owners will record ingredient purchases if unit conversion is automatic | Stock and expiry features have no data | Diary study |
| A4 | A cashier can use the sale screen with no training | Entry errors, low adoption | Prototype test with staff |
| A5 | Owners accept Rp 79.000 per month for Pro | Revenue plan fails | Pricing test |
| A6 | Rule-based answers feel useful without an LLM | Copilot feels limited | Prototype test, feedback button |
| A7 | Owners will close the day if closing takes under 2 minutes | Closing data missing | Diary study, prototype K6 |
| A8 | Low-end Android browser is good enough for the web client | Need a native app earlier | Test on a 2019-class device |
| A9 | Stated "uang di laci" matches cash sales minus cash expenses | Closing difference looks noisy | Diary study |

## Product risks

| Risk | Mitigation |
|---|---|
| Wrong profit number (missing cost, missed purchase) | Show "estimasi", label warnings, snapshot HPP, show formula |
| Owners do not trust stock numbers | Opname flow, every movement has a reason and reference |
| Guardian alerts read as accusations | Neutral wording, no names, facts + "ask the owner to check" |
| Closing difference too strict or too loose | Owner-set tolerance (default Rp 10.000) |
| Product scope grows before validation | Roadmap order; ecosystem deferred |
| Rich features confuse low-tech users | One primary action per screen, plain Indonesian |

## Technical and security risks

| Risk | Mitigation | Remaining |
|---|---|---|
| Data breach across businesses | Every query filters by `business_id` from the session; tested isolation | No pen-test yet |
| Weak PIN (4 digits) brute force | scrypt hash, login rate limit (15 per 5 min per IP+path) | No account lockout, no MFA yet |
| Token theft from browser localStorage | No-store headers, CSP, XSS escaping | A native app should use secure storage |
| Plain SQLite file on server | File permissions, backups | Encryption at rest not yet configured |
| No HTTPS in local dev | HTTPS required for production behind a reverse proxy | Deployment not done |
| Loss of data | Backup procedure documented | Backups not automated yet |

## Open legal questions

- UU PDP (UU No. 27/2022) compliance review by local counsel.
- Data processing agreement for any external OCR/LLM provider.
- QRIS live payments only through a licensed partner.
