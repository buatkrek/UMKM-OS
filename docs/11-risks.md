# 11 — Risk Assessment

Likelihood and impact are my estimates. Review them at each phase gate.

| # | Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|---|
| 1 | **Entry fatigue.** Owners stop recording after 2 weeks | High | High | 4-tap sales or fewer, receipt scan and voice early, closing 2 minutes or less, visible value on Home, weekly habit prompts |
| 2 | **Bad AI advice harms trust** | Medium | High | Numbers computed by code. AI only writes the words. Show confidence and a feedback button. Never accuse. Say "not enough data" when true |
| 3 | **Guardian misused to accuse staff** | Medium | High | Neutral wording rule. Owner-only view. Pattern-based, not person-based. No names. Explain other causes, such as a forgotten expense |
| 4 | **Offline sync bugs cause data loss or duplicates** | Medium | Very high | Append-only ledger, client UUID with idempotency, airplane-mode tests as a release gate, sync health dashboard, tested conflict rules |
| 5 | **Low-end Android performance** | Medium | Medium | Test on 2 cheap real devices from day 1. Set a performance budget. Avoid heavy visuals |
| 6 | **OCR and voice errors on Indonesian food terms and receipts** | Medium | Medium | Always confirm. Highlight low-confidence fields. Learn from user edits. Keep the manual path always visible |
| 7 | **Price resistance. Warungs pay little** | High | High | A free plan that is truly usable. Pro priced below Majoo and Moka. Annual plan. Prove value before the paywall. Realistic conversion targets of 3–5% |
| 8 | **Competitors copy features** | Medium | Medium | The moat is the data-quality loop, execution speed, and local trust, not one feature |
| 9 | **Ecosystem phases fail from low user density** | High | Medium | Do not fund the build until one city has enough active users. Run a manual pilot with letters of intent first |
| 10 | **Legal: personal data, payments, tax advice** | Medium | High | Follow UU PDP from day 1 (consent, export, delete). Use a licensed payment partner. Do not give tax or lending advice. Get local counsel before Phase 3 billing |
| 11 | **AI cost too high per user** | Medium | Medium | Nightly batch runs, cache, plan quotas, a cheap model for extraction, monitor cost per active business |
| 12 | **Delivery platform integrations expected** | Medium | Medium | Do not promise GoFood or GrabFood sync. Offer manual entry or simple summary import. Revisit with a partner deal |
| 13 | **Team scope creep** | High | High | Phase gates from [10-roadmap-and-milestones.md](10-roadmap-and-milestones.md). A new feature must replace something in the current phase or wait |
| 14 | **Supplier and collective purchasing operations load** | Medium | Medium | Keep out of the MVP. When piloted, start with few categories and manual coordination |

## Review points

- Review this list at the end of each phase.
- Add a new risk when a new external dependency appears (payment partner, OCR vendor, LLM provider, supplier network).
