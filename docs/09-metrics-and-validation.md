# 09 — Success Metrics and Validation Strategy

## 1. Success Metrics

Targets are initial hypotheses. Set real baselines during the closed beta.

| Metric | Definition | Early target | What it validates |
|---|---|---|---|
| **Activation rate** | New business reaches "active" within 7 days. Active = 3 or more sales, 1 or more expenses, 1 or more daily closings | 40% or more | Onboarding is short and the product gives value fast |
| **Daily active users (DAU)** | Owners or cashiers who open the app and record or view data on a day | Growth trend, week over week | The app is part of the daily routine |
| **Monthly active users (MAU)** | Active users in 30 days | Track DAU/MAU ratio, target 20% or more | Stickiness |
| **Transaction recording frequency** | Sales records per active business per week, and days with at least one sale per week | 5 or more days per week | The app replaces the notebook |
| **Weekly retention (W4)** | Businesses that record in week 4 after signup | 35% or more | Habit formed |
| **Monthly retention (M3)** | Businesses active in month 3 | 25% or more | Long-term value |
| **Inventory accuracy** | On stock opname, items whose counted stock matches system stock within tolerance | 90% or more after 60 days | Stock features are used and trusted |
| **Time for daily closing** | Median time from opening the closing screen to confirming close | 2 minutes or less | Zero-friction closing; removes the biggest friction point |
| **AI recommendation acceptance rate** | Insights where the user taps the suggested action or marks "helpful" | 20% or more at launch, 30% or more after tuning | The intelligence is useful, not noise |
| **Paid conversion rate** | Paying businesses / active free businesses within 60 days of paid launch | 3–5% | Willingness to pay at the chosen price |
| **Customer lifetime value (LTV)** | Average revenue per paying business × average paid lifetime in months | LTV at least 3× customer acquisition cost | Sustainable economics |

Add these support metrics:

- Receipt scan correction rate (user edits after OCR). Target: fewer than 15% of fields edited.
- Voice entry correction rate.
- Sync failure rate and average pending time.
- Crash-free sessions.

## 2. Product Validation Strategy

### Phase 1 validation (before code)

1. **Problem interviews (30 total):** 10 warung or resto, 8 coffee shops, 6 home bakeries, 6 small beverage stalls. Ask about the last real day. Do not pitch. Test whether profit visibility and stock waste are top pains.
2. **Diary study (5–8 owners, 1 week):** log how they record today, the time taken, and the errors they find at closing.
3. **Competitive teardown:** hands-on test of Majoo, Moka, Kasir Pintar, Qasir, and similar apps. Record where each fails for culinary micro-businesses.
4. **Prototype test (5–8 users):** tap through "record sale" and "tutup buku" without help. Success = the user finishes alone.
5. **Pricing test:** landing page or fake door for Pro at Rp 49.000 / Rp 79.000 / Rp 99.000 per month. Measure clicks and stated willingness to pay in interviews.

**Phase 1 exit gate.** At least 60% of interviewed owners name the profit or stock problem as a top-3 pain. At least 8 of 15 say they would use the prototype weekly.

### Phase 2 validation (closed beta)

- 25–30 businesses in one city area, mixed across the personas. Weekly check-in call for 4 weeks.
- Concierge support: the team sets up first products and the first closing with the owner. Watch how users learn. Use this to improve onboarding.
- Track before and after: closing time, days recorded per week, and the owner's stated confidence in the profit number.
- **Beta exit gate:** 20 businesses complete 14 consecutive days of records. 60% are still active at day 30. Median closing time is 2 minutes or less. No data loss.

### Phase 3 validation (intelligence)

- A/B test insight card wording: template vs AI wording. Measure acceptance and "helpful" feedback.
- Measure adoption and correction effort for voice and receipt scan. Keep only features that users choose twice.
- Dead stock pilot: measure how much stock moves through suggested promotions.

### Phase 5 validation (ecosystem)

- Collective purchasing: collect letters of intent from 50 or more businesses for 2–3 categories (for example milk, coffee beans, packaging) before building.
- Business Passport: talk to 3 or more potential partners (suppliers, cooperatives, lenders, accounting firms) about what verified data they would accept.

## 3. Assumptions to Confirm

Treat these as unconfirmed until tested:

- Willingness to pay Rp 79.000 per month.
- Owners will scan receipts.
- Owners will use voice input.
- Owners will enter HPP per product.
- Owners will record stock.
- A one-city beta group is reachable by the team.
- Recipe-based HPP is needed in the MVP.
