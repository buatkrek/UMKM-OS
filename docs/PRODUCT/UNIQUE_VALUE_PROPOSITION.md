# UNIQUE VALUE PROPOSITION

**Status:** Evaluated in Phase A. Scores are assumptions [A], 1–5.

## Evaluation of differentiators

| Feature | Customer value | Feasibility now | Complexity | Data need | Risk | Monetization | Differentiation |
|---|---|---|---|---|---|---|---|
| A. AI Business Copilot | 5 | 4 | Medium | Clean daily data | Wrong numbers erode trust | Pro | High, if numbers are right |
| B. Business Simulator | 4 | 5 | Low | 30 days of sales + expenses | Vague assumptions | Pro | High (rare in local POS) |
| C. Dead Stock Rescue | 4 | 4 | Medium | Stock ledger + expiry + sales | Waste data missing | Pro | High |
| D. Zero-Input (voice, OCR) | 5 | 2 | High | External providers | Accuracy, cost, privacy | Pro | Medium |
| E. Smart Business Guardian | 3 | 5 | Low | Closings, expenses, stock | False accusations | Pro | Medium |
| F. Collective Purchasing | 3 | 2 | High | Supplier network, liquidity | Empty marketplace | Later | High at scale |
| G. Business Passport | 2 | 2 | Medium | Consents, verified data | Liability, lending rules | Later | Low now |

## Decision

Build in this order:

1. **Core foundation**: accurate HPP + fast entry + closing + plain reports. Without this, nothing else works.
2. **Rule-based intelligence now** (no LLM needed): insights, Copilot Q&A over metrics, Simulator, Dead Stock, Guardian. **Delivered in v0.1.**
3. **Zero-input** (receipt OCR, voice) after the core has data and a provider is chosen.
4. **Ecosystem** (Collective Purchasing, Business Passport, Surplus Stock Exchange) after a trusted user base exists.

## Core promise

"Understand your real business condition, reduce unnecessary losses, and know what to do next."

Differentiation in one line: **accurate HPP + real daily profit + actionable recommendations**, computed by the database, explained in plain Indonesian.

## Rule that protects the promise

The database computes. The AI explains. Every Copilot answer and insight shows the numbers it used (`data_refs`), and says when it is rule-based or incomplete.
