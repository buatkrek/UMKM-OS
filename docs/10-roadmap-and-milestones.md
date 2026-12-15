# 10 — Product Roadmap, Development Milestones, and Implementation Sequence

## 1. Product Roadmap

Timeline assumes a small team: 1 product manager or founder, 1 designer (may be shared with the PM), 2 mobile engineers, 1 backend engineer, 1 QA (part-time is possible). Months are from kickoff. Adjust to the real team.

| Phase | Duration | Goal | Key outputs | Exit gate |
|---|---|---|---|---|
| **Phase 1: Product Foundation** | Month 0–1.5 (4–6 weeks) | Validate the problem and learn the user | 30+ interviews across 4 persona types, confirmed personas, ranked jobs-to-be-done, competitor teardown, requirements v1, design system v0, clickable prototype, pricing test | 60% or more of owners report the profit or waste problem in their top 3; 8 of 15 would use the prototype weekly |
| **Phase 2: Core MVP** | Month 1.5–4.5 (12–14 weeks) | One outlet runs fully: sales, expenses, stock, HPP, closing, profit view, offline | Android beta app, backend, sync, audit log; closed beta with 20–30 businesses in one city | 20 businesses record for 14 days in a row; 60% active at day 30; closing 2 minutes or less |
| **Phase 3: Business Intelligence** | Month 4.5–7 | Make data useful | Insight cards, Copilot (limited Q&A), receipt OCR, voice-to-transaction, performance analysis, dead stock alerts, Guardian alerts | 30% of active users act on an insight at least once per week; scan and voice entries are correct 85% or more after user edits |
| **Phase 4: Advanced Management** | Month 7–10 | Operations for growing businesses | Simulator, full Dead Stock Rescue, employees and shifts, suppliers and price history, multi-outlet with stock transfer, billing and subscriptions | 10% of active businesses pay or are multi-outlet; simulator used by 25% or more of Pro users |
| **Phase 5: Business Ecosystem** | Month 10–16+ | Network value | Collective Purchasing pilot (one city, few categories), supplier marketplace, Business Passport partner pilot, UMKM Stock Exchange if defined and validated | 50+ businesses join a group purchase again and again; 3+ partner institutions agree to accept the Passport |

**Sequencing logic.** Each phase needs the data from the phase before it:

- Phase 3 insight quality depends on Phase 2 good data.
- Phase 4 Simulator depends on 2 or more months of HPP and sales history.
- Phase 5 network depends on a dense active user base in at least one city.

## 2. Development Milestones

| Milestone | Target (from start) | Deliverable | Done when |
|---|---|---|---|
| **M0: Plan locked** | Week 2 | Validated problem statement, prioritized scope, tech stack chosen, repository scaffold, design tokens v0 | MVP scope and architecture decision records signed off |
| **M1: Design sprint** | Week 4 | Prototype of 10 core screens. User test with 5 owners | Users complete sale and closing in the prototype without help |
| **M2: Walking skeleton** | Week 6 | App shell, auth, business setup, local DB, sync push and pull, audit log | Create a product offline on the device, sync it, see it on the server |
| **M3: Core loop alpha** | Week 10 | Products, sales, expenses, inventory ledger, fixed HPP, daily closing, basic reports | The team runs a mock stall with the app for 1 week |
| **M4: Beta release** | Week 14–15 | Receipt photo attach, low stock alert, sync detail, bug fixes. Closed beta with 25 businesses | No data-loss bugs in 2 weeks of beta. Airplane-mode gate passes |
| **M5: Public free launch** | Week 18–20 | Play Store release, onboarding tutorials, support channel, analytics dashboards | 200 activated businesses. Activation 40% or more |
| **M6: Intelligence release** | Month 6–7 | Insight cards, receipt OCR, dead stock alerts, Guardian alerts, voice beta | Insight acceptance 20% or more. OCR edit rate under 15% |
| **M7: Monetization release** | Month 8 | Plans, billing, Pro and Bisnis limits | Paid conversion 3% or more at 60 days |
| **M8: Advanced release** | Month 10 | Simulator, employees, suppliers, multi-outlet | 10% of paying users use a Phase 4 feature weekly |
| **M9: Ecosystem pilot** | Month 12+ | One-city collective purchasing pilot. Passport partner pilot | First completed group purchase. One partner pilot signed |

## 3. Final Recommended Implementation Sequence

Build in this order. Do not skip a gate.

1. **Validate the problem.** Run 30 interviews and the diary study. Confirm culinary owners care first about profit clarity and stock waste. Adjust the scope if they do not.
2. **Lock MVP scope and design direction.** Finish the 10-screen prototype and test it with 5 owners. Choose Flutter or React Native based on team skill.
3. **Design the data core.** Data model, sync protocol, ID strategy, ledger rules, business-day rule. Write short architecture decision records. This is the most expensive thing to change later. Get it right before UI polish.
4. **Build the walking skeleton.** Auth (OTP + PIN), business setup, local DB, outbox sync, audit log. Test offline and online from day 1.
5. **Build the core loop.** Products and categories → sales → expenses → inventory ledger → fixed HPP → daily closing → basic reports and Home summary.
6. **Close the data-quality basics.** Low-stock alert, stock opname, void with audit, receipt photo attach, sync detail screen, plain-language profit explanation.
7. **Run the closed beta in one city (25–30 businesses).** Free. Hand-hold onboarding. Release gate: airplane-mode tests pass, no data loss, activation and day-30 retention measured.
8. **Launch free on Android.** Tune onboarding from beta findings. Instrument the metric funnel from [09-metrics-and-validation.md](09-metrics-and-validation.md).
9. **Add zero-input capture: receipt OCR first, then voice.** Always with a confirmation screen. Measure the correction rate.
10. **Add rules-based dead stock alerts and Guardian cash alerts.** Then add insight cards: rule-based first, LLM wording second. Then limited Copilot Q&A. Measure acceptance.
11. **Add billing and plans.** Pro at Rp 79.000 per month with an annual option. Test conversion and churn before adding more features.
12. **Add the Simulator** once enough businesses have 2 or more months of HPP and sales history. Then employees, suppliers, and multi-outlet.
13. **Start ecosystem pilots by hand.** Collective purchasing in one city for 2–3 supplier categories. Business Passport partner discovery. Build software only after demand is proven.

## 4. Strongest Differentiation to Protect

The loop from zero-input recording to trustworthy alerts (no accusation) to action (rescue, simulate). Protect it with data quality, not with feature count.

## 5. Most Realistic MVP

One outlet, culinary, free, Android, offline-first:

- Sales
- Expenses
- Stock
- Simple fixed HPP
- Daily closing with a cash difference check
- Plain profit report

No AI, no payments, no multi-outlet, no ecosystem. Receipt scan is the first fast follow.

## 6. Open Decisions for the Team

- Team size and budget.
- Target launch city.
- Flutter or React Native.
- Whether recipe-based HPP is in the MVP.
- Definition of "UMKM Stock Exchange".
- Legal review for billing and data consent (UU PDP).
