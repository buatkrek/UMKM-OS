# 04 — Prototype Test Script

**Goal.** Test whether 15 owners can record a sale and close the day **without help**, and whether 8 of 15 say they would use the product weekly.

**Blueprint reference:** Phase 1 exit gate in [09-metrics-and-validation.md](../09-metrics-and-validation.md); M1 in [10-roadmap-and-milestones.md](../10-roadmap-and-milestones.md).

**Input:** A clickable prototype (Figma or similar) of the core screens. No real app needed.

## 1. Participants

- 15 owners in total. Reuse interview participants who agreed to a follow-up.
- Mix: 5 warung or resto, 4 coffee shops, 3 home food or bakery, 3 beverage.
- Run 8 people first. Fix the biggest problems. Then run the last 7 on the updated prototype.
- 20–30 minutes each. In person with your phone, or screen share for video calls.
- Thank-you gift, small.

## 2. Setup

- Phone with the prototype loaded, in Indonesian, starting at the Home screen.
- One observer with the note sheet.
- Ask: "Boleh saya rekam layar dan suara untuk catatan riset?"
- Read this line at the start:
  > "Ini bukan aplikasi sungguhan. Ini hanya gambar yang bisa diketuk. Saya menguji desainnya, bukan Anda. Kalau ada yang membingungkan, itu salah desain kami. Silakan berpikir sambil bicara."

## 3. Tasks

The facilitator gives one task at a time. **Do not help.** If the participant is stuck for 60 seconds, say: "Apa yang Anda pikirkan sekarang?" Record the stuck point. Then, if needed, give a hint and mark the task as "with help".

| # | Task (say in Indonesian) | Done when | Time limit |
|---|---|---|---|
| K1 | "Daftar dan atur usaha Anda sampai masuk ke halaman utama." | Reaches Home | 3 min |
| K2 | "Tambahkan satu produk: Es Kopi Susu, harga Rp 15.000, modal Rp 7.000." | Product saved | 2 min |
| K3 | "Catat penjualan 2 Es Kopi Susu, dibayar tunai Rp 50.000." | Sale saved, receipt shown | 1 min |
| K4 | "Catat pengeluaran belanja susu Rp 85.000." | Expense saved | 1 min |
| K5 | "Cari tahu laba hari ini." | Shows today's profit number | 1 min |
| K6 | "Tutup buku hari ini. Uang di laci ada Rp 500.000." | Closing confirmed | 2 min |
| K7 | "Cari tahu produk apa yang paling laku minggu ini." | Top product screen found | 1 min |

**Follow-up probes after each task (max 2):**

- "Apa yang tadi Anda lihat di layar ini?" (comprehension)
- "Apa yang Anda harapkan terjadi setelah menekan itu?" (expectation)

## 4. Closing Questions

Ask after all tasks:

1. "Menurut Anda, aplikasi ini untuk apa?" (check that the value is understood)
2. "Bagian paling sulit apa?"
3. "Kalau ada, apa yang paling Anda suka?"
4. "Apakah Anda mau pakai ini setiap minggu? Kenapa ya / kenapa tidak?" (weekly-use signal)
5. "Kalau pakai ini setiap hari, Anda mau bayar berapa per bulan? Kalau harganya Rp 79.000 per bulan, bagaimana?" (pricing signal; full plan in file 05)
6. "Ada bagian kata yang tidak jelas?"

**Weekly-use signal scoring (task 3.4):** Yes, would use weekly = 1. No or unsure = 0. The gate needs **8 of 15** with score 1.

## 5. Observation Sheet Template

Save as `evidence/prototype-Txx.md`.

```
# Prototype Test Txx

- Date:
- Participant ID:
- Segment:
- Device used for the test:
- Facilitator:
- Recorded: yes / no

## Task results

| Task | Pass (alone) / Pass (with help) / Fail | Time | Stuck point | Quote |
|---|---|---|---|---|
| K1 Onboarding | | | | |
| K2 Add product | | | | |
| K3 Record sale | | | | |
| K4 Add expense | | | | |
| K5 Find profit | | | | |
| K6 Close day | | | | |
| K7 Top product | | | | |

## Understanding of the purpose
- Answer to "Aplikasi ini untuk apa?":

## Weekly use
- Would use weekly: yes / no / unsure
- Why:

## Loud thinking quotes (Indonesian, exact words)

## Misunderstood words or labels

## Most-liked part

## Priciest guess per month (IDR)
```

## 6. Summary Table

Fill in `findings.md`:

| ID | Segment | K1 | K2 | K3 | K4 | K5 | K6 | K7 | Tasks passed alone (of 7) | Weekly yes? |
|---|---|---|---|---|---|---|---|---|---|---|

## 7. Pass Rules

| Signal | Pass |
|---|---|
| Task K3 (record sale), passed alone | 12 of 15 or more |
| Task K6 (close day), passed alone | 10 of 15 or more |
| Task K5 (find profit), passed alone | 11 of 15 or more |
| Weekly use | 8 of 15 or more |
| Understands the purpose (correct in own words) | 12 of 15 or more |

If any signal fails, revise the prototype and retest the weakest task with 5 new participants before Phase 2. Record every change in `findings.md`.

## 8. Facilitator Rules

- Do not explain the screen before the task. Let the design speak.
- Do not defend the design. Write down the problem.
- Ask "what did you expect?" before "why didn't you see it?".
- Record time from the moment the task is read to the moment the goal is reached.
- Stop the session at 30 minutes. Fatigue hides real problems.
