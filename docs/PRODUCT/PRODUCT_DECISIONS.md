# PRODUCT DECISIONS

**Status:** Phase A. Each decision lists the alternative and the reason.

| # | Decision | Alternative | Why |
|---|---|---|---|
| PD-01 | One sector (culinary), one outlet, free MVP | All retail, multi-outlet | Fewer variables; recipe HPP is the sharpest problem |
| PD-02 | Money is integer rupiah; no decimals | Float | Avoid rounding errors in money |
| PD-03 | HPP = (ingredient cost × (1 + waste%)) ÷ yield | Fixed cost only | Matches how warung cooks actually think: batch yield and trim waste |
| PD-04 | Snapshot selling price and HPP on each sale line | Recompute from current recipe | Old profit must not change when prices change |
| PD-05 | Void creates a reversal; nothing is deleted | Delete row | Audit trail and stock consistency |
| PD-06 | Closing locks the day | Allow edits after closing | Prevents silent changes after cash is counted |
| PD-07 | Unpaid sale is not cash | Treat all sales as cash | Drawer must match counted money; receivables tracked separately |
| PD-08 | Cash tolerance default Rp 10.000, owner can change | Hardcoded tolerance | Different businesses accept different gaps |
| PD-09 | Business day can start after midnight (day_start_hour) | Calendar day | Coffee shops and night stalls close after 00:00 |
| PD-10 | Copilot is rule-based now; LLM later behind an interface | Wait for LLM | Numbers must be right; rules ship today with zero provider cost |
| PD-11 | Guardian uses neutral wording, no names | Accusatory alerts | "Never accuse" principle; facts only |
| PD-12 | Web client (mobile-first PWA) as first client | Flutter Android only | The build environment has no Flutter/Android SDK; a working client can be verified now. See PROJECT_DECISION_LOG |
| PD-13 | Phone + PIN auth, no SMS OTP yet | OTP first | OTP needs a paid provider; PIN works now and the interface can be added later |
| PD-14 | App shows "estimasi laba" and lists what is excluded | Call it "laba bersih" | Honest label; shared overheads are not fully recorded |
| PD-15 | Daily closing history shown, opening cash auto from previous closing | Ask opening cash each day | Fewer steps; override possible in the API |

## Rejected for now

- **Microservices**: too much operational cost.
- **Live QRIS payment**: needs a Bank Indonesia-licensed partner; we only record payment method.
- **Multi-outlet UI**: the data model has `outlets`, UI uses the default outlet.
- **Marketplace / stock exchange**: needs liquidity and a clear definition.
- **LLM in the write path**: AI never saves a transaction or changes a number.

## Unresolved questions

1. Should an owner be able to reopen a closed day? (API currently rejects; no reopen flow.)
2. Should discounts be allocated per line for more exact product profit? (Currently product profit uses undiscounted `line_total`.)
3. What is the legal review needed for UU PDP (Indonesia's data protection law)?
4. Which LLM and OCR providers, at what cost?
