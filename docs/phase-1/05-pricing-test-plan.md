# 05 — Pricing Test Plan

**Goal.** Find out whether culinary UMKM owners will pay for Pro, and at what price. Test before the team builds billing.

**Blueprint reference:** [08-monetization.md](../08-monetization.md) (section 7, Pricing Validation), [09-metrics-and-validation.md](../09-metrics-and-validation.md).

**Plan prices to test [A]:** Rp 49.000, Rp 79.000, and Rp 99.000 per month. Pro in the blueprint is Rp 79.000 per month or Rp 599.000 per year.

## 1. What We Want to Learn

1. Will owners pay anything monthly for the app after the free plan?
2. Which price feels fair, cheap, or too expensive?
3. Which features make the paid plan worth it? (Profit analysis, alerts, Simulator, multi-outlet, scans.)
4. Is annual billing (Rp 599.000) more attractive than monthly?
5. What does "too expensive" actually compare to? (A pack of coffee beans? A staff day? The POS they already pay for?)

## 2. Methods

Use two methods together. Do not rely on one.

### A. Interview van Westendorp questions (in all 30 interviews, Part F)

After the owner has described their problems, explain the Pro plan in one sentence:
> "Ada paket berbayar berisi analisis laba, peringatan stok, dan rekomendasi tindakan."

Ask these four questions:

1. At what monthly price would this be **too expensive** to consider? (terlalu mahal)
2. At what monthly price would it be **expensive, but you would still think about it**? (mahal, tapi masih dipikirkan)
3. At what monthly price would it be a **good deal**? (murah / wajar)
4. At what monthly price would it be **so cheap** that you doubt the quality? (terlalu murah, curiga kualitasnya)

Record all four numbers. Note the range where "expensive" meets "good deal". That is the acceptable price range.

### B. Fake-door landing test

Run a small ad or landing page test. Use a simple page that describes Pro.

- **Audience:** culinary UMKM owners, one city or online culinary groups. Use small paid ads or community posts.
- **Page content:** one headline, 3 benefits (profit details, stock alerts, recommended actions), plan card, price.
- **Three price versions:** Rp 49.000, Rp 79.000, and Rp 99.000 per month. Assign randomly. Same page, only the price changes.
- **Call to action:** "Coba gratis" or "Daftar daftar tunggu" (waitlist). Do not take payment.
- **Track:** page visits, button clicks, sign-ups with phone or WhatsApp, and how many click through to the price.
- **Sample target:** at least 300 visits per price version. If traffic is low, treat results as directional only and say so.
- **Do not:** fake a checkout and take money. Do not claim the app is ready if it is not. The button must say what it really does (for example "Daftar daftar tunggu").

### C. Optional: small real prepay signal (only if the team wants a hard signal)

If a few pilot owners are very interested, offer an early-bird Pro at Rp 79.000 for 3 months, fully refundable. Record how many pay. Refund quickly if the beta does not start. This is the strongest signal, but only do it with clear terms and a simple refund. Check with local counsel first.

## 3. Test Design

| Item | Choice |
|---|---|
| Interview questions | All 30 interviewees |
| Landing test prices | Rp 49.000 / Rp 79.000 / Rp 99.000 per month |
| Landing test sample goal | 300 visits per price version (900 total) |
| Primary metric | Click-through to sign-up per price version |
| Secondary metric | Cost per sign-up (if paid ads used) |
| Decision price | The highest price with click-through close to the lowest price |
| Annual check | Ask 5–10 warm owners: "Rp 599.000 per tahun, hemat 2 bulan — tertarik?" |

## 4. Results Template

### Interview price questions (one row per owner)

Save as `evidence/pricing-interviews.csv`:

```
id,segment,too_expensive_idr,expensive_but_consider_idr,good_deal_idr,too_cheap_idr,reaction_to_79000,compares_to
```

Summary table for `findings.md`:

| Segment | Too expensive (median) | Expensive but consider (median) | Good deal (median) | Too cheap (median) | Acceptable range |
|---|---|---|---|---|---|
| Warung / resto | | | | | |
| Coffee shop | | | | | |
| Bakery / home food | | | | | |
| Beverage | | | | | |
| All | | | | | |

### Landing test

| Price version | Visits | Clicks to CTA | Click rate | Sign-ups | Sign-up rate | Notes |
|---|---|---|---|---|---|---|
| Rp 49.000 | | | | | | |
| Rp 79.000 | | | | | | |
| Rp 99.000 | | | | | | |

## 5. Decision Rules

- **Rp 79.000 looks right** if the acceptable range from interviews covers Rp 79.000 for most segments, and the Rp 79.000 landing version gets click-through within about 25% of the lowest price.
- **Price too high** if the acceptable range is mostly below Rp 79.000, or the Rp 79.000 click rate is much lower than Rp 49.000. In that case, consider Rp 59.000–69.000, or keep Rp 79.000 with a lower annual price, and test again with 5 owners.
- **Price too low** if owners pick Rp 99.000 as "good deal" more often than lower prices. Raise the test range.
- **No signal** if too few people answer or traffic is too low. Say "no signal". Keep the pricing plan as a hypothesis and test again during the beta (M4–M5).
- The goal is not to find one exact number. The goal is to confirm the Pro plan has a price that enough owners accept.

## 6. Record and Report

Write a 1-page section in `findings.md`:

1. Price range per segment (table).
2. Landing test result per price.
3. Chosen test price for Phase 2–3 and why.
4. Most valued paid features (what owners mention as the reason to pay).
5. What owners compare the price to (for example "the price of 1 kg of coffee beans").
6. Limits of the test (sample size, traffic, bias).

## 7. Limits to State Plainly

- Stated willingness to pay is not proof of payment. Only real payment is.
- Small samples give direction, not certainty.
- Ads and landing pages may reach a different group from real customers. Note who clicked.
- Recheck prices against the market before finalizing. Competitor prices change (Majoo Rp 249.000 and Moka Rp 299.000 per outlet per month were seen in December 2026).
