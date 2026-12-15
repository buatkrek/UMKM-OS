# 01 — Product Overview, Vision, and Problem

## 1. Executive Product Overview

**Product.** UMKM OS is a mobile-first business operating system for Indonesian culinary UMKM. It runs the daily work (sales, expenses, stock, daily closing) and then explains the business and tells the owner what to do next.

**Core insight.** Most Indonesian point-of-sale (POS) apps stop at recording. They show reports but do not turn data into action. Many owners also fail to enter good data, because entry takes time. So the data that would drive intelligence is missing.

**Strategy.** Build a closed loop:

```
Easy to record (zero-input) → clean data → understand (Copilot)
→ act (Dead Stock Rescue, Simulator) → more recorded data
```

The differentiated value is the loop, not any single feature. Each extra recorded transaction makes the next insight better. This is the moat.

**Recommended MVP.** A narrow set of core tools for one outlet:

- Onboarding.
- Product and HPP (cost of goods sold) setup.
- Fast sale entry.
- Expense entry, with receipt photo scan as an early patch.
- Stock with simple movements.
- Daily closing.
- A plain-language profit view.
- One light differentiator: a neutral cash-difference check at closing.

Keep voice input, the Copilot, and Dead Stock Rescue for Phase 3. See [10-roadmap-and-milestones.md](10-roadmap-and-milestones.md) for the order.

**Key decisions.**

1. Start with one sector (culinary) and one problem set (daily operations and knowing real profit).
2. Do not build the ecosystem (collective purchasing, stock exchange, passport) before there is a trusted core and a user base. They need liquidity and trust, which take time.
3. The MVP does not depend on AI or payments. AI is added after the data model and data quality are proven.
4. Build a modular monolith, not microservices.

## 2. Product Vision and Mission

**Vision [C].** Every Indonesian UMKM owner runs the business with the same clarity and decision power that large companies have.

**Mission [C].** Give UMKM owners one simple mobile app that records daily operations without effort, explains performance in plain language, and recommends concrete next steps.

**Product philosophy [C].** Record what happened. Explain what happened. Explain why. Tell the owner what to do next.

**Principles.**

- The owner is a business person, not an accountant. Use plain Indonesian words, not accounting jargon.
- Trust first. The user owns the data. No data is sold or shared without clear consent.
- Action over reporting. Every insight must come with a suggested action.
- Work offline, sync when online.
- Never accuse. Guardian flags anomalies for the owner to check. It never names a person as a suspect.

## 3. Problem Statement

**Confirmed problems [C].** Owners have limited time, limited technical skill, and simple workflows. They need to record sales, expenses, stock, and HPP, and they need to understand profit.

**Working problem statement [A].**
Culinary UMKM owners cannot see their real profit and cannot control stock waste, because daily data lives in notebooks, memory, and chat orders. Existing apps ask for too much data entry and give back reports the owner cannot turn into action.

**Key problems to validate [A].**

1. **Unknown real profit.** Owners know cash in the drawer, but not profit after HPP, waste, and overhead.
2. **Entry friction.** Recording a sale, an expense, and stock use takes too many taps and too much time during busy hours.
3. **Stock loss.** Food businesses lose margin to expired or slow stock. Owners notice late.
4. **No trustworthy HPP.** Recipe-based HPP changes with ingredient prices. Owners rarely update it.
5. **Weak closing.** Cash and sales are not reconciled daily. Small leaks stay hidden.
6. **No decision support.** Reports show numbers but do not answer "what should I do?"
7. **Unstable internet.** Apps that stop without a connection lose trust fast.

**What this is not.** Not a general accounting system. Not a marketplace. Not a lending app. Each of those is a later layer or a partner integration.

## 4. Market context

- QRIS (the national QR code standard) is now the most common retail payment method in Indonesia. By late 2025 there were an estimated 41 million QRIS merchants, and more than 90% of them are estimated to be MSMEs (source: MFAT market report, June 2026). Most owners already pay with QRIS and use WhatsApp.
- The existing POS market covers recording well, with monthly prices mostly from about Rp 55.000 (annual plans) to Rp 249.000–299.000 per outlet per month for Majoo and Moka. See [08-monetization.md](08-monetization.md) for sources and positioning.
- Most competitors lead with POS, stock, and reports. Few close the loop from data to a concrete next action. That gap is the opportunity.
