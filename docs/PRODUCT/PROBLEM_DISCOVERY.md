# PROBLEM DISCOVERY

**Status:** Phase A synthesis. Problems are hypotheses [A] until the Phase 1 kit is run.

## Method and evidence

- Prior blueprint research (December 2026) and the 23-deliverable plan in `docs/01-…` to `docs/11-…`.
- Validation kit ready in `docs/phase-1/` (30 interviews, diary study, competitor teardown, prototype test, pricing test). Not yet run: no interview data exists at this date.
- No market statistics are invented here. Numbers in the blueprint are labeled [A] or cite a source.

## Problems culinary UMKM owners face

| # | Problem | How often | Cost to owner | Existing software |
|---|---|---|---|---|
| P1 | Unknown real profit. Owner sees cash in the drawer, not profit after HPP, waste, overhead | Daily | High: wrong pricing and expansion decisions | Reports exist, but need good data |
| P2 | Entry friction. Recording takes too many taps during rush hours | Daily | High: data is missing | POS exists, recipe and stock entry is heavy |
| P3 | Stock loss: expired, damaged, slow stock | Weekly | High: direct margin loss | Rarely tracked well; expiry lots often missing |
| P4 | No trustworthy HPP. Ingredient prices change; recipes are in the owner's head | Weekly | High: margin silently shrinks | Fixed cost field, recipe support is weak |
| P5 | Weak daily closing. Cash not reconciled; small leaks stay hidden | Daily | Medium–High | Expected-cash and difference rarely shown |
| P6 | No decision support. Reports show numbers without "what should I do?" | Weekly | Medium | Mostly static reports |
| P7 | Unstable internet breaks POS apps | Variable | High when it happens | Varies |

## Problems that cost money most

P1, P3, P4, P5. These are the focus of the MVP and the rule-based Guardian and Dead Stock features.

## Problems the product does not solve (yet)

Tax reporting, payroll, live payment capture (QRIS is recorded manually; a licensed gateway partner is needed), lending, and a supplier marketplace.

## Open questions to validate in Phase 1

1. Do at least 60% of owners put P1 or P3 in their top 3 pains?
2. Will owners enter a recipe (or HPP) once, if the app then keeps it current?
3. Will owners record ingredient purchases if unit conversion is automatic?
4. Is Rp 79.000 per month acceptable for Pro?

See [../phase-1/README.md](../phase-1/README.md) for the gate.
