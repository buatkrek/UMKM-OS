# 03 — Unique Value Proposition Analysis, Feature Matrix, and MVP Scope

## 1. UVP Scoring

Scoring: 1–5 per criterion. Feasibility is the inverse of technical complexity. Scores are my judgment and need validation in Phase 1.

| Concept | Customer value | Feasibility | Differentiation | Business potential | Key dependency | Score |
|---|---|---|---|---|---|---|
| **Zero-Input Management** | 5 | 3 | 4 | 4 | Speech-to-text (STT) and OCR vendor, confirmation UX, offline queue | 16 |
| **Dead Stock Rescue** | 5 | 5 | 4 | 3 | Stock movements, plus expiry and reorder data | 17 |
| **Smart Business Guardian** | 4 | 5 (rules first) | 4 | 3 | Daily closing, cash records, audit logs | 16 |
| **AI Business Copilot** | 5 | 4 | 3 | 5 | Clean data, metrics engine, LLM cost | 17 |
| **Business Simulator** | 4 | 4 | 5 | 3 | Reliable HPP and sales history | 16 |
| **Business Passport** | 3 | 2 | 5 | 5 | Verified data, consent, partner demand | 15 |
| **Collective Purchasing** | 4 | 2 | 4 | 5 | Operations team, supplier relations, user density | 15 |

## 2. Analysis Per Concept

**A. AI Business Copilot.** High value and the public face of the product. Plain "chat with your data" is becoming common, so it is not a moat by itself. Risk: one unclever answer destroys trust. Keep it narrow and reliable: 3–5 insight types tied to real numbers, each with a suggested action. Rule: the software computes the numbers, the AI writes the sentence.

**B. Business Simulator.** Strongest visible "wow" and hardest to copy. Medium effort: it needs the HPP model and simple math (price ±, volume ±, discount, break-even). It needs 4–8 weeks of real sales history to be useful. Put it right after a stable MVP, not before.

**C. Dead Stock Rescue.** Highest value-to-effort ratio. Food businesses feel waste directly. Most competitors show only low-stock alerts, not "your stock is becoming a loss, here is what to do." Evidence: stock movement dates and optional expiry dates. Good early differentiator.

**D. Collective Purchasing.** Real problem (small buyers pay more), but it is an operations and trust business, not only software. It needs many active businesses in one area and supplier agreements. Defer to Phase 5. Run a manual pilot first.

**E. Business Passport.** Strong long-term moat. Low feasibility now: verified performance needs months of good data, and sharing with lenders raises legal and consent duties. Value depends on partners that do not exist yet. Defer. Build the foundation in the MVP (audit logs, data export, consent records) so the passport stays possible.

**F. Zero-Input Management.** High customer value: it removes the root cause of bad data. Voice and OCR are feasible but carry error risk, so every capture must end in a confirmation screen. Order: receipt photo OCR → voice command → invoice → shared-order parsing (WhatsApp order text copy-paste).

**G. Smart Business Guardian.** High trust value and low cost if built as a rules engine first. Wording is a product risk. Say "cash is Rp 25.000 lower than expected. Check these 3 shifts," not "your staff took money." Keep alerts in the owner's view only.

## 3. Prioritization Tiers

- **Tier 1 (core and early differentiators):** clean records, closing cash check (Guardian-lite), receipt photo input, Dead Stock Rescue basic alert, Copilot insight cards.
- **Tier 2 (build after data exists):** full zero-input (voice), Simulator, profitability analysis, multi-outlet, employees, suppliers.
- **Tier 3 (ecosystem, needs network and partners):** Collective Purchasing, Business Passport, UMKM Stock Exchange, supplier marketplace.

**Strongest differentiation.** The closed loop: zero-input recording gives clean data; the Guardian and Dead Stock Rescue give trustworthy, non-accusing alerts; the Simulator and Copilot give actions. Competitors can copy one feature, not the whole loop.

**Open point.** "UMKM Stock Exchange" has no definition in the brief. **[A]** Proposal: a listing board where verified businesses list surplus stock, used equipment, or small business opportunities for other UMKM. Keep it low priority until defined.

## 4. Product Feature Matrix

| Module | Features | Phase | MVP? | Depends on |
|---|---|---|---|---|
| **Account** | Phone OTP, PIN, business creation, staff invites, roles | 2 | Yes | — |
| **Business profile** | Name, sector, currency (IDR), timezone, outlet, tax setting | 2 | Yes | Account |
| **Dashboard** | Today's sales, expenses, profit, quick actions, insight cards | 2 | Yes | Sales, expenses |
| **Products** | Products, categories, price, HPP, units, active/inactive | 2 | Yes | Business |
| **Sales** | Cart, discounts, payment method (cash / QRIS-manual / transfer), void, receipt | 2 | Yes | Products, inventory |
| **Expenses** | Manual entry, categories, note, photo attachment | 2 | Yes | Business |
| **Inventory** | Stock in/out, low-stock threshold, stock opname, movements ledger | 2 | Yes | Products |
| **HPP** | Fixed cost per product; optional recipe-based HPP | 2 | Yes | Products |
| **Reports** | Sales, expenses, profit summary, product ranking | 2 | Yes | Sales, expenses, HPP |
| **Daily closing** | Day close, cash count, difference check, lock | 2 | Yes (basic) | Sales, expenses |
| **Audit log** | Who did what, when; append-only | 2 | Yes (basic) | Account |
| **Sync engine** | Offline store, outbox, conflict handling | 2 | Yes | All |
| **AI Copilot** | Insight cards, "why" explanations, next actions, Q&A | 3 | No | Clean data, metrics engine |
| **Voice-to-transaction** | Speak a sale or expense, confirm, save | 3 | No | Sync, products |
| **Receipt / invoice scan** | Photo → draft expense or invoice, confirm | 3 (first patch) | No | OCR vendor, expenses |
| **Performance analysis** | Trend, margin by product, period comparison | 3 | No | Reports |
| **Inventory alerts / Dead Stock Rescue** | Slow stock, excess, near-expiry, suggested promo or bundle | 3 (basic), 4 (full) | No | Inventory practice and expiry dates |
| **Guardian** | Rules alerts: cash differences, odd voids, stock mismatches | 3 (rules in Phase 2) | Partly | Closing, audit log |
| **Simulator** | Price, discount, volume, break-even | 4 | No | HPP, sales history |
| **Employees** | Staff list, roles, shift, cashier summary | 4 | No | Account, closing |
| **Suppliers** | Supplier list, purchase list, price history | 4 | No | Products |
| **Multi-outlet** | Outlets, stock transfer, consolidated view | 4 | No | Inventory |
| **Collective Purchasing** | Group buy pools, supplier offers | 5 | No | Suppliers, density |
| **UMKM Stock Exchange** | Surplus asset listing board (definition pending) | 5 | No | Passport, density |
| **Business Passport** | Shareable summary, consent control, export | 5 | No | 6+ months of data |
| **Supplier marketplace / integrations** | Supplier catalog, payment and e-commerce hooks | 5 | No | Partners |

## 5. MVP Scope and Prioritization

**Goal.** An owner can run one outlet fully in the app for 30 days and trust the profit number.

### Must have (MVP)

- Phone OTP login, one business per user, owner role, basic cashier role.
- Business setup wizard in 4 steps or fewer.
- Products with price and HPP; categories; units.
- Sales entry in 4 taps or fewer for a repeat item; cart; quantity; discount; payment method; manual QRIS or transfer label.
- Expense entry with category and photo attachment.
- Inventory with a ledger: stock in, stock out from sales, low-stock threshold, stock opname.
- Simple HPP: fixed cost per product in the MVP. Recipe BOM (bill of materials, the ingredient list) is optional. Decision point: test it in interviews.
- Reports: today, 7 days, 30 days; sales, expenses, profit estimate, top products.
- Daily closing: expected cash = opening cash + cash sales − cash expenses. The owner enters counted cash. The app shows the difference (Guardian-lite).
- Offline-first sync and a basic audit log.
- Indonesian UI and IDR format (`Rp 25.000`).

### Should have (MVP patch if schedule allows)

- Receipt photo → draft expense with user confirmation.
- Product stock adjustment with reason codes.
- Share receipt or report as image (WhatsApp friendly).
- PIN lock for app open.

### Could have (Phase 3)

- Voice-to-transaction, Copilot, Dead Stock Rescue, customer list, shift management.

### Will not have (out of MVP)

- Online payment capture through a QRIS API. Use a manual QRIS label first.
- Accounting ledger (journal, balance sheet), tax filing, payroll.
- Delivery platform (GoFood/GrabFood) integrations. **[A]** They are not available to small apps without partner deals. Do not promise them.
- A chat assistant in the core path. The app must run fully without AI.
- Multi-outlet, employees, suppliers, marketplace, passport.

### Why this scope

It solves the first three jobs (record, close, see profit) and builds the high-quality data that the Phase 3 differentiators need. It leaves out every module that depends on data or partners that do not exist yet.
