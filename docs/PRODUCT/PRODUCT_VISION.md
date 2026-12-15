# PRODUCT VISION

**Status:** Working draft, Phase A. Date: 2026-12-15.

## Product

UMKM OS is a mobile-first business operating system for Indonesian culinary UMKM (warung, resto, coffee shop, catering, bakery, home food, beverage, small snack producers).

**Core promise:** understand your real business condition, reduce unnecessary losses, and know what to do next.

## Vision

Every Indonesian UMKM owner runs the business with the same clarity that large companies have.

## Mission

Give owners one simple app that records daily operations with little effort, explains performance in plain Indonesian, and recommends concrete next steps.

## Principles

1. Indonesian by default. IDR, Asia/Jakarta (WIB/WITA/WIT), plain words.
2. Mobile-first for low-end Android.
3. Offline-friendly by design (planned; see limits in `docs/IMPLEMENTATION_STATUS.md`).
4. Never accuse. Alerts show facts and ask the owner to check.
5. The owner owns the data. Consent before sharing.
6. The database computes numbers. AI only explains them.
7. Do not over-engineer. Start with one outlet, one sector.

## Positioning

UMKM OS — the intelligent operating system for Indonesian UMKM.

Initial differentiation: accurate HPP (cost of goods) + real daily profit + actionable recommendations. The strong advantage is the closed loop:

```
easy record -> clean data -> understand (Copilot) -> act (Dead Stock Rescue, Simulator) -> more data
```

## What is shipped now (v0.1)

A working modular monolith (Node.js + SQLite) and a mobile-first web client (PWA-ready shell) with: auth, business setup, products, ingredients, recipes and HPP, sales, expenses, stock ledger, daily closing, reports and CSV export, rule-based Copilot, simulator, dead stock list, Guardian alerts, roles and audit log. Details: `docs/IMPLEMENTATION_STATUS.md`.

## Related

- [PROBLEM_DISCOVERY.md](PROBLEM_DISCOVERY.md)
- [UNIQUE_VALUE_PROPOSITION.md](UNIQUE_VALUE_PROPOSITION.md)
- Blueprint: [../01-product-overview.md](../01-product-overview.md)
