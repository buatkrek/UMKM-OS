# 02 — One-Week Diary Study Template

**Goal.** See how owners really record the business, how long it takes, and where errors happen. Interviews give opinions. The diary gives behavior.

**Blueprint reference:** [09-metrics-and-validation.md](../09-metrics-and-validation.md) (Phase 1 validation, item 2).

## 1. Design

- **Participants:** 5–8 owners. Mix: at least 2 warung or resto, 2 coffee shops, 2 home food or bakery, 1–2 beverage. Pick from interview participants who accept.
- **Length:** 7 days.
- **Method:** Light. One short message at opening, one at closing, plus a photo of any record they already make. No new work for the owner. If a diary is too heavy, they stop.
- **Channel:** WhatsApp (most owners use it daily).
- **Incentive:** small thank-you at the end (for example Rp 100.000 pulsa or a voucher). State it at the start.
- **Consent:** ask before day 1. Say what you collect and why. Use participant IDs (D01 … D08) in shared files.

## 2. What We Want to Learn

1. Where records live today (notebook, memory, chat, app).
2. How many minutes per day go to recording and closing.
3. Errors found at closing (cash short, forgotten expense, wrong price).
4. Stock waste events and how they are noticed.
5. Whether ingredients have known costs.
6. What the owner does when the internet is down.

## 3. Daily Messages

Short. Send at the same time each day. The owner replies in text or voice note.

**Morning check (at opening):**
> "Selamat pagi Bu/Pak. Mulai hari ini ya. Boleh ceritakan singkat: jam berapa buka, dan catatan apa yang disiapkan hari ini?"

**Evening check (at or after closing), 4 short questions:**
> "Selamat malam. Tiga pertanyaan singkat ya:
> 1. Hari ini berapa transaksi kira-kira?
> 2. Jam berapa tutup, dan berapa lama cek uang kas?
> 3. Ada kejadian tidak biasa hari ini? (uang kurang, bahan terbuang, harga naik, internet mati)
> 4. Kalau ada, boleh kirim foto catatannya?"

Keep replies open: voice notes are fine. Transcribe or quote the key part.

## 4. Diary Capture Sheet

One file per participant: `evidence/diary-Dxx.md`.

```
# Diary Dxx

- Segment:
- Outlet:
- Contact channel: WhatsApp
- Consent to keep notes: yes / no
- Incentive sent: yes / no
- Start date:        End date:

## Baseline (day 0)
- Current tools:
- Usual closing time:
- Score for "I know my profit today": 1–5

## Daily log

| Day | Date | Opening time | Transactions (approx.) | Closing time | Minutes for cash check | Cash difference found? (IDR or none) | Unusual event | Photo received? | Notes |
|---|---|---|---|---|---|---|---|---|---|
| 1 | | | | | | | | | |
| 2 | | | | | | | | | |
| 3 | | | | | | | | | |
| 4 | | | | | | | | | |
| 5 | | | | | | | | | |
| 6 | | | | | | | | | |
| 7 | | | | | | | | | |

## Event codes for "Unusual event"
- CASH = cash short or excess
- WASTE = expired, damaged, or unused stock
- FORGOT = forgot to record a sale or expense
- PRICE = ingredient price change
- OFFLINE = internet or app problem
- LOST = record lost or unreadable
- OTHER

## Selected quotes (Indonesian, exact words)

## Week summary
- Days recorded fully:
- Total minutes on cash check (sum):
- Number of CASH events:
- Number of WASTE events:
- One thing the participant wants fixed:
- End score for "I know my profit today": 1–5
```

## 5. End-of-Week Short Call (15 minutes)

Ask after day 7:

1. "Paling sulit apa minggu ini?"
2. "Ada catatan yang hilang atau salah?"
3. "Kalau ada fitur ajaib, apa yang paling membantu?"
4. "Setelah mencoba ini, apakah Anda mau lihat prototipe kami?"

## 6. Analysis Plan

After all diaries finish, summarize in `findings.md`:

| Output | How to compute |
|---|---|
| Median minutes per day for cash check | Median of daily minutes across all days |
| Cash difference frequency | Days with a CASH event / total days |
| Waste frequency | Days with a WASTE event / total days |
| Recording completeness | Days with complete records / total days |
| Top 3 friction events | Count event codes |
| Change in profit confidence score | End score − baseline score |

Mark each blueprint assumption as Confirmed / Rejected / Unclear.
