# 02 — Target Market, Personas, and Jobs-to-Be-Done

## 1. Target Market

**Initial market [C].** Small restaurants, food stalls (warung makan), coffee shops, home-based food businesses, small beverage businesses, small bakeries.

**Later expansion [C].** Other UMKM sectors (retail, services, production). The data model must allow other sectors, but the product copy and flows start culinary-only.

**Best early fit segment [A].** Businesses with:

- 1 outlet, 1–4 staff.
- 30–150 transactions per day.
- 20–150 products or menu items.
- A smartphone-based owner who already uses WhatsApp and QRIS.

**Launch geography [A].** One city or city area for the closed beta (for example Bandung, Yogyakarta, Solo, or a Jakarta suburb). Keep support close to users. Expand after retention is proven.

## 2. User Personas

Personas below are working hypotheses. Confirm them with the Phase 1 interviews.

| Persona | Profile | Goals | Pains | Tech comfort |
|---|---|---|---|---|
| **Bu Sari, warung makan owner** (42) | One stall, 3 helpers, cash and QRIS, budget Android phone | Know daily profit, stop money leaks | Busy at lunch, writes in a notebook, distrusts complex apps | WhatsApp, QRIS, low-end Android |
| **Mas Dito, coffee shop owner** (28) | Coffee shop, 2nd outlet planned, sells via GoFood/GrabFood | Track margin per menu, plan a 2nd outlet | Menu costs change, stock of milk and beans is guesswork | Very comfortable, spreadsheets |
| **Pak Hadi, home bakery owner** (38) | Home bakery, orders via WhatsApp, pre-orders | Price cakes correctly, plan ingredient buying | HPP per cake is unclear, ingredients spoil | Medium; uses phone photos a lot |
| **Mbak Rina, cashier (staff)** (22) | Shift cashier for a small restaurant | Fast checkout, correct shift handover | Rush hours, memory errors at closing | High, wants speed |

**Persona implications.**

- Bu Sari drives simplicity and "no jargon". She needs 3-tap sales entry and one closing screen.
- Mas Dito drives HPP, multi-outlet, and the simulator.
- Pak Hadi drives receipt photo input and Dead Stock Rescue (ingredients).
- Mbak Rina drives the role split (owner sees everything, cashier sees the till only) and audit logs.

**Anti-persona [A].** Businesses with more than 5 outlets, full accounting teams, or franchise operations. They need a different product.

## 3. Jobs-to-Be-Done

### Functional jobs

1. When a customer buys, I want to record the sale in seconds so the day's numbers are complete.
2. When I buy ingredients or pay a bill, I want to record it fast and attach a receipt so I do not lose the cost.
3. When the day ends, I want to close the till and know cash matches sales so I can go home with confidence.
4. When profit drops, I want to know why (price, cost, waste, or volume) so I can fix it.
5. When stock sits too long or nears expiry, I want a way to turn it into cash before it is lost.
6. When I change a price or run a promo, I want to see the profit effect before I try it.
7. When I reorder from suppliers, I want to know what to buy and how much.

### Emotional jobs

- Feel in control of the business, not controlled by it.
- Feel confident about money decisions.
- Avoid the fear of being cheated by staff. Guardian must answer this without accusing anyone.

### Social jobs

- Look like a credible business to suppliers, landlords, and lenders.
- Grow from "warung" to "business".

### Job → feature mapping

| Job | MVP | Later |
|---|---|---|
| Fast sale entry | Kasir flow, quick product buttons | Voice-to-transaction |
| Fast expense entry | Manual expense, receipt photo OCR (early patch) | Invoice scan, shared order import |
| Daily closing | Closing screen with cash difference check | Guardian pattern alerts |
| Understand profit | Profit summary by period and product | Copilot explanations, profitability analysis |
| Rescue dead stock | Low-stock alerts only | Dead Stock Rescue engine |
| Test decisions | — | Business Simulator |
| Reorder | Simple stock-in with optional supplier name | Supplier module, Collective Purchasing |
| Credibility | — | Business Passport |

## 4. Assumptions to check in Phase 1

- Owners rank profit clarity and stock waste as top-3 pains. **[A]**
- Owners will enter a simple HPP per product during setup. **[A]**
- Owners will use receipt photos for ingredient buying. **[A]**
- Owners will pay Rp 79.000/month for Pro. **[A]**
- Recipe-based HPP is needed in the MVP. **[A]** Test. Start with fixed HPP per product and add recipes only if interviews demand it.
