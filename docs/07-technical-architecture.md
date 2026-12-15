# 07 — Technical Architecture, AI Strategy, and Offline-First Strategy

## 1. Technical Architecture Proposal

### Summary

| Layer | Choice | Why |
|---|---|---|
| Mobile app | **Flutter**, Android first, iOS later from the same code base | One code base. Good performance on low-end Android. Strong SQLite support. Good Indonesian text support. Wide hiring pool in Indonesia |
| Local data | **SQLite (Drift)**. The local DB is the app's source of truth | Full offline work. Fast lists |
| App state | Riverpod or Bloc. Choose one and keep it | Predictable and testable |
| Backend | **Modular monolith** in TypeScript (NestJS or Fastify) | Small team, one deploy. Clear modules: auth, business, sales, inventory, finance, insights, sync. Modules can split out later |
| API | REST, JSON, OpenAPI contract, versioned `/v1` | Simple for mobile. Easy to document. Batch endpoints for sync |
| Database | **PostgreSQL** (managed), filtered by `business_id` | Relational data, strong constraints, JSONB where useful |
| Cache and queue | Redis for cache and rate limits. A Postgres job table for background work | Keep it simple. Add more only when load needs it |
| Files | S3-compatible object storage in an Indonesia or Singapore region, signed URLs | Receipt and product photos |
| Auth | Phone OTP (SMS or WhatsApp provider) + PIN. Short-lived access token + rotating refresh token. Device list | Common for Indonesian users. No password to forget |
| Hosting | One cloud region near Indonesia (Jakarta or Singapore). Containers. Managed Postgres. Nightly backups and point-in-time recovery | Latency, data residency, simple operations |
| CI/CD and monitoring | GitHub Actions. Staging and production. Crash and error tracking. Structured logs. Sync health dashboard | See sync failures early |
| AI | An `insights` module inside the monolith. An external LLM API behind an interface | Provider can change. Cost control. No AI in the critical write path |
| Payments later | QRIS through a licensed payment gateway partner (for example Midtrans, Xendit, DOKU) | UMKM OS must not act as a payment provider without a Bank Indonesia licence |

### Why not other options

- **React Native:** also a good choice. Pick Flutter if the team has no strong React Native experience. Both meet the needs. Decide in week 1 and do not revisit.
- **Microservices:** too much operational cost for an early startup. A modular monolith gives the same boundaries for less money.
- **Serverless everywhere:** cold starts and sync-heavy workloads add complexity. Not needed at the start.
- **GraphQL:** adds tooling burden with no clear gain for one mobile client.

### Core API groups

- `POST /auth/otp/request`, `/auth/otp/verify`, `/auth/pin`
- `GET/POST/PATCH /businesses`, `/outlets`, `/members`
- `GET/POST/PATCH /products`, `/categories`, `/recipes`
- `POST /sync/push` (batch of changes with client IDs and idempotency keys)
- `GET /sync/pull?cursor=` (records changed since the cursor)
- `POST /transactions`, `/transactions/:id/void`
- `POST /expenses`, `/stock/movements`, `/closings`
- `GET /reports/summary`, `/reports/products`
- `GET /insights`, `POST /insights/:id/feedback` (Phase 3)
- `POST /attachments/upload-url`

### Multi-tenancy

- Every query is filtered by `business_id` from the session token.
- Cashier tokens carry a narrower permission set.
- Use a repository layer or database policy that cannot forget the filter.
- Never accept `business_id` from the request body for access decisions.

### Security and Privacy

- TLS everywhere. Certificate pinning is optional; weigh it against update complexity.
- Managed disk encryption at rest.
- Encrypt or hash sensitive fields such as phone numbers where full search is not needed.
- Follow Indonesia's Personal Data Protection Law (UU No. 27/2022, "UU PDP"): record consent, allow data export and account deletion, limit access, keep a breach plan. Confirm the details with local counsel.
- Audit logs are append-only. Normal support tools cannot edit them.
- Support access to customer data needs the owner's approval in the app and is logged.

### Scalability Path

Start with one Postgres and one app instance. Watch sync payload size, database connections, and AI spend.

First scaling steps, in order:

1. Background job workers.
2. Summary tables for reports.
3. Read replica for reports.
4. Split the insights and sync modules if needed.

Partition large tables (inventory_movements, audit_logs, transactions) by month when they grow.

### Rough Infrastructure Cost

For up to about 1.000 active businesses: USD 150–400 per month for hosting, database, storage, and monitoring, plus OTP and AI costs per use. Confirm with real quotes. **[A]**

---

## 2. AI Integration Strategy

### Principle: the database computes, the AI explains

Every number in an AI message comes from a metrics query. The AI only chooses words, order, and suggested actions. This prevents the failure "the AI made up my profit."

### Pipeline

```
Data (transactions, expenses, stock, closings, audit logs)
   → Metrics engine (SQL views / service): typed facts for a period
   → Rule-based detectors: margin drop, cost jump, slow stock,
     cash difference pattern, best sellers
   → Insight generator: template or LLM that turns facts + rule into
     Indonesian headline, "why" (2–4 sentences), 1 suggested action, confidence
   → Guardrails: number check (all numbers must exist in input facts),
     banned accusatory words, 3 recommendations at most, no legal,
     tax, medical, or lending advice
   → business_insights table (with data_refs) → Home insight cards
```

### AI features and approach

| Feature | Approach | Phase |
|---|---|---|
| Insight cards ("margin fell; why") | Rules + LLM wording, or templates first | 3.0 |
| "Ask Copilot" limited Q&A | LLM over typed metrics tools (for example `getProfit(period)`). Never raw SQL | 3.1 |
| Voice-to-transaction | Speech-to-text (Indonesian) → structured draft → confirmation screen → normal transaction | 3.1 |
| Receipt and invoice scan | OCR + LLM extraction into draft fields → confirmation | 3.0 |
| Supplier price list parsing (later) | OCR + extraction | 4.0 |

### Voice flow rules

- A voice record never becomes a transaction without user confirmation.
- Show the parsed result as an editable form. Example: "Jual 2 kopi susu dan 1 roti, tunai Rp 50.000 — benar?"
- Highlight low-confidence fields.
- Keep the original text for audit.

### Model choice and cost

- Use one strong commercial LLM API with Indonesian support behind an interface. No provider is chosen yet.
- Start with an inexpensive model for extraction and wording. Move to a better model only for Q&A if quality needs it.
- Cost controls: generate insights nightly in batches, cache per business per period, set daily quotas per plan, cap Q&A turns, and send facts only (not raw transaction rows).

### Privacy

- Business data goes to the LLM only for that business's own insights.
- No cross-business data in prompts or training.
- Tell users in plain language what the AI sees, and let them turn AI features off.
- No insight is shared with a third party without explicit consent. The `consents` table gates this.

### Quality measurement

- Recommendation acceptance rate.
- Feedback (helpful / not helpful).
- Percent of insights marked wrong.
- Weekly spot-check of outputs against source numbers.
- Latency: p95 under 5 s for cards (precomputed), under 8 s for Q&A.

---

## 3. Offline-First Strategy

### Model: local-first with sync

- The app reads and writes the local SQLite database at all times. Screens never wait for the network to show data.
- Each local write adds a row to an outbox (the list of changes waiting to sync). A sync worker sends outbox batches to `/sync/push` when online.
- The server acknowledges each record by client ID. The app marks it as synced. Retries are safe because the server rejects duplicate client IDs (idempotency).
- The app pulls server changes with a cursor (`updated_at` + ID). The first login loads the business data for that outlet.

### Conflict rules

Pick one rule per data type.

- **Ledger data** (transactions, line items, inventory movements, expenses, closings, audit logs): append-only. These never conflict. A void or reversal is a new record.
- **Master data** (products, categories, suppliers): last write wins by server time, with a version number. If the losing device had a local edit, show "data changed on another device" and keep the old value in audit.
- **Derived totals** (stock on hand, expected cash): always recomputed from the ledger on the device. Never merged.
- **Closing lock:** a closing on the server closes the day. A device that edits a closed day receives a rejection and asks the owner to reopen with a reason (audited).

### What needs the network

- Login and OTP (first time).
- Staff invites.
- Subscription changes.
- AI insights.
- Photo upload (photos wait in the background).

### Edge cases to handle

- **Wrong phone clock:** the business date uses the device time at capture. Flag it if the server sees a large time difference. The closing screen shows the date clearly.
- **Duplicate taps:** the client ID makes a double send harmless.
- **App closed mid-sync:** the outbox is stored on disk and resumes on next open.
- **Storage full:** warn early. Compress photos. Limit the local photo cache.
- **Logout with unsynced data:** block logout until sync completes, or ask for explicit confirmation.
- **Large catalogs:** load in parts. Keep a local search index.

### UX for offline

- Small banner: "Mode offline — data tersimpan di perangkat."
- Sync badge on Home with the pending count.
- No error pop-ups for offline saves. Show a calm state.
- Sync details screen shows what is waiting and offers retry.

### Testing standard

Every MVP feature has an airplane-mode test:

1. Complete the task offline.
2. Reconnect.
3. Verify exactly one record on the server.

This test is a release gate.
