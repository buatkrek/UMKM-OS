# TECHNICAL DECISIONS

**Status:** As built in v0.1. Full cross-project log: [../PROJECT_DECISION_LOG.md](../PROJECT_DECISION_LOG.md).

| # | Decision | Alternatives | Reason |
|---|---|---|---|
| TD-01 | Node.js 24 ESM JavaScript, zero runtime dependencies | TypeScript + NestJS/Fastify | Node 24 has SQLite, test runner, crypto, HTTP built in. No compile step, no package supply chain, fast install |
| TD-02 | SQLite via `node:sqlite` | PostgreSQL, better-sqlite3 | No database server is available here. SQLite enforces constraints and runs everywhere. Migrations are plain SQL, so a move to PostgreSQL stays open |
| TD-03 | Custom small router in `http.js` | Express/Fastify | Only ~25 endpoints. The router keeps auth, rate limit, body limit, security headers in one place |
| TD-04 | Opaque random bearer tokens, SHA-256 hash in DB | JWT | No signing secret to manage; logout and PIN change revoke instantly |
| TD-05 | scrypt PIN hash | bcrypt/argon2 | Built into Node, memory-hard, no native dependency |
| TD-06 | Mobile-first web client (vanilla JS SPA) | Flutter Android app | Build machine lacks Flutter, Dart, Java, Android SDK. A working, testable client is better than untested Dart code. Flutter remains the plan for the Android app |
| TD-07 | One `products` table for menu products and ingredients (`kind`) | Separate `ingredients` table | Recipes reference product rows; stock ledger is uniform; less duplication |
| TD-08 | Stock balance derived by SUM over movements | `inventory.qty_on_hand` column | Cannot drift; offline merges later stay simple |
| TD-09 | Recipe items store ingredient qty for `yield_qty` portions; sale deducts `qty × item.qty ÷ yield_qty` | Pre-divide per portion | Keeps owner's recipe readable (e.g. 1 kg batch yields 20) |
| TD-10 | Ingredient cost updated on every purchase to last unit cost | Weighted average cost | Simple for owners to understand. Weighted average is a possible upgrade |
| TD-11 | Business date from timezone and `day_start_hour` | UTC date | Stalls open past midnight |
| TD-12 | Estimated profit uses recorded expenses; shared costs excluded | Allocate overheads | Honest label, no fake precision |
| TD-13 | Rule-based Copilot and insights | LLM first | Deterministic numbers, no cost, no data leaving the server. LLM can be added to word answers later |
| TD-14 | Deduction uses aggregated usage per product and a partial unique index | Per-line movements | One movement per product per sale; DB blocks double deduction |
| TD-15 | Static assets served with strict CSP; inline styles allowed | No inline styles | The UI uses a few inline layout styles; scripts stay strictly `self` |

## Known technical debt

1. `insights.js` imports two unused helpers with `void` statements; remove when editing next.
2. `renderJualTab` save flow re-fetches after save and re-renders twice; harmless but can be simplified.
3. The web client stores its token in `localStorage`. A native app must use secure storage.
4. No request-id logging; errors log to stderr only.
5. Rate-limit buckets live in process memory; a multi-instance deploy needs a shared store.
6. `GET /v1/products` computes HPP per product in a loop; fine for small catalogs, watch large ones.
