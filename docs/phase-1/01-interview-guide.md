# 01 — 30-Interview Guide: Culinary UMKM Owners

**Goal.** Validate the problem statement and the top pains. Do not pitch the product.

**Blueprint reference:** [02-market-personas-jtbd.md](../02-market-personas-jtbd.md), [09-metrics-and-validation.md](../09-metrics-and-validation.md).

## 1. Sample Plan

30 interviews, matched to the blueprint personas.

| Segment | Count | Persona | Must have |
|---|---|---|---|
| Small restaurants and food stalls (warung makan) | 10 | Bu Sari | 1 outlet, 1–4 staff, 30–150 sales per day |
| Coffee shops | 8 | Mas Dito | 1–2 outlets, sells online or dine-in |
| Home-based food businesses and bakeries | 6 | Pak Hadi | Sells by order (WhatsApp, pre-order) |
| Small beverage businesses | 6 | Bu Sari variant | 1 outlet, simple menu |

**Also target 2–3 cashiers** (Mbak Rina type) if the owner allows. Their notes do not count in the 30 but feed the staff role work.

**Screener questions (ask before booking):**

1. Do you own or manage a food or drink business? (Must be yes.)
2. How many outlets? (1–2 for the main sample.)
3. How many sales in a typical day? (About 30 or more.)
4. How do you record sales now? (Any answer is fine.)
5. What phone do you use? (Note Android model and rough age.)

**Scheduling rules.**

- 30–45 minutes per interview.
- In person at the business is best for the first 10. Later calls or video are fine.
- Best times: after the lunch rush or before opening. Ask the owner.
- Small thank-you gift is fine (for example a drink or a small voucher). Keep it small.

## 2. Before the Interview

- [ ] Consent line ready: "Saya akan mencatat. Boleh saya rekam untuk riset? Jawaban dipakai untuk memperbaiki produk, bukan untuk iklan."
- [ ] Note sheet printed or opened: `interview-notes-Pxx.md`
- [ ] Timer set (45 minutes)
- [ ] No product screens shown
- [ ] Tracker row opened in `interview-tracker.csv`

## 3. Interview Script

### Part A — Warm-up (5 minutes)

- "Terima kasih sudah meluangkan waktu. Ceritakan sedikit tentang usaha ini: sudah berapa lama, siapa saja yang kerja, jam buka."
- Record: business type, age, staff count, hours, outlets.

### Part B — The last real day (15 minutes)

Anchor on a real day. Ask about yesterday or the last busy day.

1. "Ceritakan kemarin dari buka sampai tutup. Apa saja yang Anda catat?"
2. "Bagaimana Anda tahu berapa uang yang masuk kemarin?"
3. "Bagaimana Anda tahu berapa laba kemarin? Boleh lihat catatannya?"
4. "Di mana Anda mencatat pengeluaran, misalnya belanja bahan?"
5. "Kapan terakhir kali Anda menghitung uang kas di laci?"

**Probe:** "Lalu apa?", "Bagaimana caranya?", "Berapa lama biasanya?" Use the owner's own words. Note exact words for quotes.

### Part C — Problem ranking (10 minutes)

Show the seven problems on a card set (one phrase each, in Indonesian). Ask the owner to pick the **top 3** that cost them the most. Then ask why.

Indonesian card labels (use these exact words):

| Code | Card label (Indonesian) | Blueprint problem |
|---|---|---|
| P1 | Tidak tahu laba asli | Unknown real profit |
| P2 | Mencatat terlalu ribet | Entry friction |
| P3 | Stok terbuang atau kedaluwarsa | Stock loss |
| P4 | Harga modal (HPP) tidak pasti | No trustworthy HPP |
| P5 | Uang tidak cocok saat tutup warung | Weak closing |
| P6 | Laporan tidak membantu mengambil keputusan | No decision support |
| P7 | Aplikasi bermasalah kalau internet mati | Unstable internet |

After the pick, ask:

- "Kenapa yang ini paling penting?"
- "Kapan terakhir kali ini terjadi? Apa akibatnya?"
- "Apa yang sudah Anda coba untuk mengatasinya?"

**Record:** the top-3 codes for each owner. This feeds the 60% exit gate.

### Part D — Current tools and behavior (10 minutes)

1. "Aplikasi apa saja yang Anda pakai untuk usaha?" (WhatsApp, QRIS apps, GoFood/GrabFood, POS app, Excel, notebook.)
2. If a POS or bookkeeping app is used: "Coba tunjukkan bagaimana Anda mencatat satu penjualan." (Watch; do not help.)
3. "Apa bagian yang paling menjengkelkan dari aplikasi itu?"
4. "Kalau pernah berhenti pakai aplikasi, kenapa berhenti?"
5. "Berapa biaya aplikasi per bulan? Berapa yang wajar menurut Anda?"
6. "Kalau internet mati di jam ramai, apa yang terjadi?"

### Part E — HPP and stock (if not covered)

- "Bagaimana Anda tahu harga modal satu porsi? Kapan terakhir dihitung?"
- "Kalau harga bahan naik, apakah harga jual ikut diubah? Kapan?"
- "Bahan apa yang paling sering terbuang? Berapa banyak per minggu?"
- "Bagaimana Anda memutuskan berapa banyak beli bahan?"

### Part F — Future and close (5 minutes)

- "Kalau ada satu hal yang bisa diperbaiki dari pencatatan usaha, apa itu?"
- "Kalau ada aplikasi yang bisa membantu, apa yang paling Anda takutkan?"
- "Boleh saya hubungi lagi nanti untuk melihat prototipe?"
- Thank the owner.

## 4. Note Sheet Template

Save as `evidence/interview-notes-Pxx.md`.

```
# Interview Pxx

- Date:
- Segment: warung / resto / coffee shop / bakery / home food / beverage / cashier
- Location and city:
- Duration:
- Consent to record: yes / no (notes only)
- Interviewer / note taker:

## Business facts
- Business name (or code):
- Age of business:
- Outlets:
- Staff count:
- Hours:
- Sales per day (approx.):
- Average ticket (IDR):
- Phone:

## Top-3 problem cards
1. P_ — why:
2. P_ — why:
3. P_ — why:

## How they record today
(notebook, memory, app, Excel, WhatsApp)

## Quotes (exact words, Indonesian)
- "..."

## Tools used
| Tool | How used | Monthly cost | What they like | What they hate |
|---|---|---|---|---|

## HPP and stock notes

## Closing routine notes

## Offline / internet notes

## Willingness signals
- Time for daily closing today:
- Stated monthly pay for an app: IDR
- Reaction to Rp 79.000 per month (if asked):

## Surprises and assumptions proved wrong

## Follow-up
- Prototype test ok: yes / no
- Diary study ok: yes / no
```

## 5. Interview Tracker

Create `evidence/interview-tracker.csv` with these columns:

```
id,date,segment,city,duration_min,consent,top1,top2,top3,uses_pos,uses_app_name,uses_qris,records_hpp,records_stock,closing_routine,mins_closing_today,pay_stated_idr,prototype_yes,diary_yes,notes_file
```

## 6. Coding and Analysis

1. Copy every top-3 pick into a count table: P1 … P7. Count how many of the 30 put each problem in the top 3, and how many put it at #1.
2. List exact quotes for each problem. Keep 2–3 best quotes per problem.
3. Mark each blueprint assumption as Confirmed / Rejected / Unclear:
   - Owners rank profit clarity and stock waste as top-3 pains.
   - Owners will enter a simple HPP per product.
   - Owners will use receipt photos for ingredients.
   - Owners will pay Rp 79.000 per month.
   - Recipe-based HPP is needed in the MVP.
   - Owners will record stock.
4. Check the gate: **≥ 60% of the 30 put P1 or P3 in the top 3** (or another pain clearly dominates). Write the result in `findings.md` with the counts.

## 7. Quality Rules

- Do not ask leading questions such as "Bukankah laporan aplikasi membingungkan?"
- Do not explain what UMKM OS will do until Part F, and then only in one sentence.
- If the owner shows a notebook or phone, ask to see the real record. Evidence beats memory.
- Stop the interview at 45 minutes. Respect the owner's time.
