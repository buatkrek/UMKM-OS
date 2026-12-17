// Rule-based insights, Copilot, Business Simulator, Dead Stock, and Guardian alerts.
// Every number is computed from the database. No LLM is connected.
// Insight cards carry `code`, `params`, `action_code` and `data_refs` so the frontend can
// show them in Indonesian or English. `title`, `body`, `suggested_action` stay Indonesian.
import { audit } from "../db.js";
import { addDays, businessDate } from "../lib/dates.js";
import { roundRupiah } from "../lib/money.js";
import { lowStock, expiringLots, stockOnHand } from "../lib/stock.js";
import * as v from "../lib/validate.js";
import { getBusiness } from "../services.js";
import { requireBusiness } from "./auth.js";
import { summary } from "../services/reportService.js";

const rupiah = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");

function today(db, businessId) {
  const b = getBusiness(db, businessId);
  return businessDate(new Date(), b.timezone, b.day_start_hour);
}

// Product sales in a period: qty, revenue, cogs, profit.
function productSales(db, businessId, from, to) {
  return db
    .prepare(
      `SELECT ti.product_id, MAX(ti.name_snapshot) AS name, SUM(ti.qty) AS qty,
              SUM(ti.line_total) AS revenue, SUM(ROUND(ti.hpp_snapshot * ti.qty)) AS cogs
       FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id
       WHERE t.business_id = ? AND t.business_date BETWEEN ? AND ? AND t.status = 'completed'
       GROUP BY ti.product_id`
    )
    .all(businessId, from, to)
    .map((r) => ({ product_id: r.product_id, name: r.name, qty: Number(r.qty), revenue: Number(r.revenue), cogs: Number(r.cogs), profit: Number(r.revenue) - Number(r.cogs) }));
}

function unusualExpenses(db, businessId, to) {
  const since = addDays(to, -29);
  const rows = db.prepare("SELECT id, amount, business_date, note FROM expenses WHERE business_id = ? AND business_date BETWEEN ? AND ? AND status = 'recorded' ORDER BY business_date DESC").all(businessId, since, to);
  if (rows.length < 5) return null;
  const sorted = rows.map((r) => r.amount).sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const flagged = rows.filter((r) => r.amount > Math.max(median * 3, 50000)).slice(0, 3);
  return flagged.length ? { median, flagged } : null;
}

export function buildInsights(db, businessId) {
  const date = today(db, businessId);
  const business = getBusiness(db, businessId);
  const cards = [];
  const t = summary(db, businessId, date, date);
  const y = summary(db, businessId, addDays(date, -1), addDays(date, -1));
  const profitDown = t.estimated_profit < y.estimated_profit && y.transaction_count > 0;
  cards.push({
    id: "profit-today",
    type: "profit",
    severity: "info",
    code: "profit_today",
    params: { profit: t.estimated_profit, sales: t.sales_total, cogs: t.cogs_total, expenses: t.expenses_total, yesterday_profit: y.estimated_profit },
    action_code: profitDown ? "check_expenses_today" : "record_all",
    title: `Estimasi laba hari ini ${rupiah(t.estimated_profit)}`,
    body: `Penjualan ${rupiah(t.sales_total)}, HPP ${rupiah(t.cogs_total)}, pengeluaran ${rupiah(t.expenses_total)}. Kemarin: estimasi laba ${rupiah(y.estimated_profit)}. Angka dihitung dari data tercatat.`,
    data_refs: { date, sales_total: t.sales_total, cogs_total: t.cogs_total, expenses_total: t.expenses_total, estimated_profit: t.estimated_profit, yesterday_profit: y.estimated_profit },
    suggested_action: profitDown ? "Lihat laporan pengeluaran untuk melihat pos yang naik hari ini." : "Catat semua penjualan dan pengeluaran sampai tutup buku.",
  });

  const week = productSales(db, businessId, addDays(date, -6), date);
  if (week.length > 0) {
    const best = [...week].sort((a, b) => b.profit - a.profit)[0];
    cards.push({
      id: "top-profit-product",
      type: "product",
      severity: "info",
      code: "top_product_week",
      params: { name: best.name, qty: best.qty, revenue: best.revenue, profit: best.profit },
      action_code: "keep_stock",
      title: `${best.name} paling menguntungkan 7 hari terakhir`,
      body: `Terjual ${best.qty}, omzet ${rupiah(best.revenue)}, laba kotor ${rupiah(best.profit)}.`,
      data_refs: { product_id: best.product_id, name: best.name, qty: best.qty, revenue: best.revenue, profit: best.profit },
      suggested_action: `Pastikan bahan untuk ${best.name} tersedia di jam ramai.`,
    });
  }

  const thisWeek = summary(db, businessId, addDays(date, -6), date);
  const prevWeek = summary(db, businessId, addDays(date, -13), addDays(date, -7));
  if (prevWeek.expenses_total > 0 && thisWeek.expenses_total > prevWeek.expenses_total * 1.2) {
    const pct = Math.round(((thisWeek.expenses_total - prevWeek.expenses_total) / prevWeek.expenses_total) * 100);
    cards.push({
      id: "expense-rise",
      type: "expense",
      severity: "warning",
      code: "expense_rise_week",
      params: { pct, this_period: thisWeek.expenses_total, previous_period: prevWeek.expenses_total },
      action_code: "check_expense_categories",
      title: `Pengeluaran naik ${pct}% dibanding minggu lalu`,
      body: `7 hari terakhir ${rupiah(thisWeek.expenses_total)}, sebelumnya ${rupiah(prevWeek.expenses_total)}.`,
      data_refs: { this_period: thisWeek.expenses_total, previous_period: prevWeek.expenses_total, percent_up: pct },
      suggested_action: "Buka Laporan dan periksa kategori pengeluaran terbesar.",
    });
  }

  const low = lowStock(db, businessId);
  if (low.length > 0) {
    cards.push({
      id: "low-stock",
      type: "stock",
      severity: "warning",
      code: "low_stock",
      params: { count: low.length },
      action_code: "buy_before_peak",
      title: `${low.length} bahan atau produk stoknya menipis`,
      body: low.slice(0, 5).map((p) => `${p.name}: sisa ${p.qty_on_hand} ${p.unit} (minimum ${p.min_stock})`).join("; "),
      data_refs: { items: low.map((p) => ({ product_id: p.id, name: p.name, unit: p.unit, qty: p.qty_on_hand, min_stock: p.min_stock })) },
      suggested_action: "Catat pembelian bahan sebelum jam ramai.",
    });
  }

  const expiring = expiringLots(db, businessId, 7, date);
  if (expiring.length > 0) {
    const value = expiring.reduce((s, l) => s + l.qty, 0);
    cards.push({
      id: "expiring",
      type: "dead_stock",
      severity: "warning",
      code: "expiring_soon",
      params: { count: expiring.length },
      action_code: "use_first",
      title: `${expiring.length} stok bahan kedaluwarsa dalam 7 hari`,
      body: expiring.slice(0, 5).map((l) => `${l.name}: ${l.qty} ${l.unit}, sisa ${l.days_left} hari`).join("; "),
      data_refs: { lots: expiring.map((l) => ({ name: l.name, qty: l.qty, unit: l.unit, days_left: l.days_left, expires_at: l.expires_at })), total_qty: value },
      suggested_action: "Pakai bahan ini lebih dulu atau buat promo hari ini.",
    });
  }

  const lastClosing = db.prepare("SELECT * FROM daily_closings WHERE business_id = ? ORDER BY business_date DESC LIMIT 1").get(businessId);
  if (lastClosing && Math.abs(lastClosing.difference) > business.cash_tolerance) {
    cards.push({
      id: "cash-difference",
      type: "guardian",
      severity: "alert",
      code: "cash_difference",
      params: { difference: Math.abs(lastClosing.difference), date: lastClosing.business_date, counted: lastClosing.counted_cash, expected: lastClosing.expected_cash, tolerance: business.cash_tolerance },
      action_code: "recheck_cash",
      title: `Selisih kas ${rupiah(Math.abs(lastClosing.difference))} saat tutup buku ${lastClosing.business_date}`,
      body: `Uang di laci ${rupiah(lastClosing.counted_cash)}, perkiraan ${rupiah(lastClosing.expected_cash)}. Selisih adalah fakta catatan, bukan tuduhan.`,
      data_refs: { business_date: lastClosing.business_date, counted_cash: lastClosing.counted_cash, expected_cash: lastClosing.expected_cash, difference: lastClosing.difference, tolerance: business.cash_tolerance },
      suggested_action: "Periksa ulang catatan penjualan tunai dan pengeluaran hari itu.",
    });
  }

  const unusual = unusualExpenses(db, businessId, date);
  if (unusual) {
    for (const e of unusual.flagged) {
      cards.push({
        id: `unusual-expense-${e.id}`,
        type: "guardian",
        severity: "warning",
        code: "unusual_expense",
        params: { amount: e.amount, date: e.business_date, median: unusual.median },
        action_code: "check_receipt",
        title: `Pengeluaran ${rupiah(e.amount)} pada ${e.business_date} lebih besar dari biasanya`,
        body: `Nilai tengah pengeluaran 30 hari terakhir ${rupiah(unusual.median)}. Periksa apakah catatan ini benar.`,
        data_refs: { expense_id: e.id, amount: e.amount, median_30d: unusual.median },
        suggested_action: "Cek struk atau catatan. Jika salah, batalkan dan catat ulang.",
      });
    }
  }
  return { date, cards };
}

function parsePeriod(q) {
  if (/hari ini|today/.test(q)) return 1;
  if (/minggu|week/.test(q)) return 7;
  if (/bulan|month/.test(q)) return 30;
  return 7;
}

function periodLabel(days, lang) {
  if (lang === "en") return days === 1 ? "today" : `the last ${days} days`;
  return days === 1 ? "hari ini" : `${days} hari terakhir`;
}

// Small localized text helper for the rule-based Copilot answer.
function phrases(lang) {
  const en = lang === "en";
  return {
    note: en
      ? "Answers are calculated directly from your business data. A language model (LLM) is not connected."
      : "Jawaban dihitung langsung dari data usaha Anda. AI bahasa (LLM) belum terhubung.",
    noSalesProducts: (days) =>
      en ? `No sales recorded in the last ${days} days. Record a sale first, then ask again.` : `Belum ada penjualan tercatat dalam ${days} hari terakhir. Catat penjualan dulu, lalu tanya lagi.`,
    topProducts: (label, rows) =>
      (en ? `Most profitable products for ${label}: ` : `Produk paling menguntungkan ${label}: `) +
      rows.map((p, i) => (en ? `${i + 1}) ${p.name}, gross profit ${rupiah(p.profit)} from ${p.qty} sold` : `${i + 1}) ${p.name}, laba kotor ${rupiah(p.profit)} dari ${p.qty} terjual`)).join("; ") +
      (en ? ". Gross profit = revenue - COGS." : ". Laba kotor = omzet - HPP."),
    profit: (label, s) =>
      en
        ? `Estimated profit for ${label}: ${rupiah(s.estimated_profit)}. Revenue ${rupiah(s.sales_total)}, COGS ${rupiah(s.cogs_total)}, operating expenses ${rupiah(s.expenses_total)}. Revenue includes every completed sale, including unpaid sales; profit subtracts the COGS snapshot stored at sale time and recorded operating expenses.`
        : `Estimasi laba ${label} ${rupiah(s.estimated_profit)}. Penjualan ${rupiah(s.sales_total)}, HPP ${rupiah(s.cogs_total)}, pengeluaran ${rupiah(s.expenses_total)}. ${s.profit_note}`,
    noExpenses: (label) => (en ? `No expenses recorded for ${label}.` : `Belum ada pengeluaran tercatat ${label}.`),
    expenses: (label, total, cats) =>
      en
        ? `Operating expenses for ${label} total ${rupiah(total)}. Largest: ${cats.slice(0, 3).map((c) => `${c.category} ${rupiah(c.total)}`).join(", ")}.`
        : `Pengeluaran ${label} total ${rupiah(total)}. Terbesar: ${cats.slice(0, 3).map((c) => `${c.category} ${rupiah(c.total)}`).join(", ")}.`,
    usedLast7: (used) =>
      (en ? "Most used ingredients in the last 7 days: " : "Bahan paling banyak terpakai 7 hari terakhir: ") +
      used.map((u) => `${u.name} ${Math.round(u.used * 1000) / 1000} ${u.unit}`).join(", "),
    lowStock: (low) =>
      (en ? "Low stock: " : "Stok menipis: ") + low.map((p) => `${p.name} (${p.qty_on_hand} ${p.unit} left)`).join(", "),
    stockTail: (en2) => (en2 ? " Add stock via Catat > Bahan Masuk." : " Tambahkan stok lewat Catat > Bahan Masuk."),
    noStockData: (en2) =>
      en2 ? "No ingredient usage data yet. Record purchases and sales of products with recipes first." : "Belum ada data pemakaian bahan. Catat pembelian bahan dan penjualan produk beresep dulu.",
    priceHave: (en2) =>
      en2
        ? "You can test price changes, discounts, or ingredient cost increases in Laporan > Simulasi usaha. For example: open the simulator, enter a 10% price increase, then view the estimated profit."
        : "Anda bisa menguji perubahan harga, diskon, atau kenaikan harga bahan di menu Laporan > Simulasi usaha. Contoh: buka Simulasi, isi kenaikan harga jual 10%, lalu lihat perkiraan laba.",
    priceNone: (en2) => (en2 ? "No sales to simulate yet. Record sales for at least one week first." : "Belum ada penjualan untuk disimulasikan. Catat penjualan minimal satu minggu dulu."),
    unknown: (en2) =>
      en2
        ? "I do not understand the question yet. Try asking: 'What is my profit today?', 'Which product is most profitable?', 'Why did my expenses rise?', or 'Which ingredients are low in stock?'"
        : "Saya belum paham pertanyaannya. Coba tanya: 'Berapa keuntungan saya hari ini?', 'Produk mana yang paling menguntungkan?', 'Kenapa pengeluaran saya naik?', atau 'Bahan apa yang stoknya menipis?'",
  };
}

// ---------- Copilot: historical analysis on top of the existing rule-based answers ----------
// Every figure comes from the database for the authorized business. No LLM is connected.
function pad2(n) {
  return String(n).padStart(2, "0");
}

function yearRange(year, date) {
  const y = Number(date.slice(0, 4));
  return { from: `${year}-01-01`, to: year === y ? date : `${year}-12-31` };
}

function shiftYearBack(dateStr) {
  const y = Number(dateStr.slice(0, 4)) - 1;
  const md = dateStr.slice(5);
  if (md === "02-29") return `${y}-02-28`;
  return `${y}-${md}`;
}

function monthLabel(key, lang) {
  try {
    return new Intl.DateTimeFormat(lang === "en" ? "en-US" : "id-ID", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${key}-15T00:00:00Z`));
  } catch {
    return key;
  }
}

function monthlySummary(db, businessId, from, to) {
  const out = [];
  let [y, m] = from.slice(0, 7).split("-").map(Number);
  const endKey = to.slice(0, 7);
  for (let guard = 0; guard < 600; guard += 1) {
    const key = `${String(y).padStart(4, "0")}-${pad2(m)}`;
    const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
    const firstDay = `${key}-01`;
    const lastDay = `${key}-${pad2(last)}`;
    const f = firstDay < from ? from : firstDay;
    const t2 = lastDay > to ? to : lastDay;
    const s = summary(db, businessId, f, t2);
    out.push({ month: key, revenue: s.sales_total, cogs: s.cogs_total, expenses: s.expenses_total, net_profit: s.estimated_profit, transaction_count: s.transaction_count });
    if (key === endKey) break;
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
  return out;
}

function productMetrics(db, businessId, from, to) {
  return productSales(db, businessId, from, to).map((r) => ({ ...r, margin_pct: r.revenue > 0 ? Math.round((r.profit / r.revenue) * 1000) / 10 : null }));
}

function ingredientCostChanges(db, businessId, from, to) {
  const rows = db
    .prepare(
      `SELECT m.product_id, p.name, p.unit, m.unit_cost, m.business_date
       FROM inventory_movements m JOIN products p ON p.id = m.product_id
       WHERE m.business_id = ? AND m.type = 'purchase' AND p.kind = 'ingredient' AND m.business_date BETWEEN ? AND ?
       ORDER BY m.product_id, m.business_date, m.created_at`
    )
    .all(businessId, from, to);
  const map = new Map();
  for (const r of rows) {
    const entry = map.get(r.product_id) || { product_id: r.product_id, name: r.name, unit: r.unit, first_cost: Number(r.unit_cost), first_date: r.business_date, last_cost: Number(r.unit_cost), last_date: r.business_date };
    entry.last_cost = Number(r.unit_cost);
    entry.last_date = r.business_date;
    map.set(r.product_id, entry);
  }
  return [...map.values()]
    .filter((e) => e.first_cost > 0)
    .map((e) => ({ ...e, change_pct: Math.round(((e.last_cost - e.first_cost) / e.first_cost) * 1000) / 10, change_abs: e.last_cost - e.first_cost }));
}

function dataBounds(db, businessId) {
  const r = db
    .prepare(
      `SELECT MIN(d) AS mn, MAX(d) AS mx FROM (
         SELECT business_date AS d FROM transactions WHERE business_id = ? AND status = 'completed'
         UNION ALL SELECT business_date AS d FROM expenses WHERE business_id = ? AND status = 'recorded'
       )`
    )
    .get(businessId, businessId);
  return r && r.mn ? { from: r.mn, to: r.mx } : null;
}

function pctDelta(current, previous) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / Math.abs(previous)) * 1000) / 10;
}

// Returns { answer, facts } for historical / advisory questions, or null when the question
// belongs to the original Copilot intents below.
function answerAdvanced(db, businessId, date, q, lang) {
  const en = lang === "en";
  const fPct = (p) => (p === null || p === undefined ? (en ? "n/a" : "tidak tersedia") : `${p > 0 ? "+" : ""}${Math.round(p * 10) / 10}%`);
  const years = [...new Set([...q.matchAll(/\b(20\d{2})\b/g)].map((m) => Number(m[1])))].filter((y) => y >= 2000 && y <= 2100).sort((a, b) => a - b);
  const curYear = Number(date.slice(0, 4));
  const yRange = (y) => yearRange(y, date);
  const yLabel = (y) => (en ? `in ${y}` : `tahun ${y}`);
  const yShort = (y) => (en ? (y === curYear ? `${y} (year to date)` : String(y)) : y === curYear ? `${y} (sampai ${date})` : String(y));

  // A. Compare two explicit years (for example "between 2024 and 2025").
  if (years.length >= 2 && /(banding|compare|perubahan|change|naik|turun|vs|versus|between|antara|bagaimana|how|difference|selisih)/.test(q)) {
    const [y1, y2] = [years[0], years[1]];
    const r1 = yRange(y1);
    const r2 = yRange(y2);
    const s1 = summary(db, businessId, r1.from, r1.to);
    const s2 = summary(db, businessId, r2.from, r2.to);
    const revPct = pctDelta(s2.sales_total, s1.sales_total);
    const netPct = pctDelta(s2.estimated_profit, s1.estimated_profit);
    const txPct = pctDelta(s2.transaction_count, s1.transaction_count);
    const answer = en
      ? `Revenue ${yShort(y2)} was ${rupiah(s2.sales_total)} versus ${rupiah(s1.sales_total)} ${yShort(y1)} (${fPct(revPct)}). Net profit was ${rupiah(s2.estimated_profit)} versus ${rupiah(s1.estimated_profit)} (${fPct(netPct)}). Transactions: ${s2.transaction_count} versus ${s1.transaction_count} (${fPct(txPct)}). Revenue ${yShort(y1)}: ${rupiah(s1.sales_total)}. These figures cover recorded transactions in the business date range of each year; net profit subtracts COGS (historical HPP) and recorded operating expenses.`
      : `Omzet ${yShort(y2)} sebesar ${rupiah(s2.sales_total)} dibanding ${rupiah(s1.sales_total)} ${yShort(y1)} (${fPct(revPct)}). Estimasi laba bersih ${rupiah(s2.estimated_profit)} dibanding ${rupiah(s1.estimated_profit)} (${fPct(netPct)}). Jumlah transaksi ${s2.transaction_count} dibanding ${s1.transaction_count} (${fPct(txPct)}). Omzet ${yShort(y1)}: ${rupiah(s1.sales_total)}. Angka dihitung dari transaksi dan pengeluaran tercatat pada rentang tanggal masing-masing tahun; laba bersih sudah dikurangi HPP (snapshot historis) dan pengeluaran tercatat.`;
    return { answer, facts: { intent: "year_compare", years: [y1, y2], earlier: { year: y1, range: r1, revenue: s1.sales_total, net_profit: s1.estimated_profit, transaction_count: s1.transaction_count }, later: { year: y2, range: r2, revenue: s2.sales_total, net_profit: s2.estimated_profit, transaction_count: s2.transaction_count }, revenue_change_pct: revPct, net_profit_change_pct: netPct } };
  }

  // B. This year so far versus the same period last year.
  if (/(tahun lalu|last year|previous year)/.test(q) && /(banding|compare|dibanding|kinerja|performance|vs|versus|perubahan|change|bagaimana|how)/.test(q) && !/(harga|biaya|cost|price|bahan|ingredient)/.test(q)) {
    const cur = { from: `${curYear}-01-01`, to: date };
    const prev = { from: `${curYear - 1}-01-01`, to: shiftYearBack(date) };
    const a = summary(db, businessId, cur.from, cur.to);
    const b = summary(db, businessId, prev.from, prev.to);
    const revPct = pctDelta(a.sales_total, b.sales_total);
    const netPct = pctDelta(a.estimated_profit, b.estimated_profit);
    const expPct = pctDelta(a.expenses_total, b.expenses_total);
    const answer = en
      ? `Year to date (${cur.from} to ${cur.to}) compared with the same period last year (${prev.from} to ${prev.to}): revenue ${rupiah(a.sales_total)} vs ${rupiah(b.sales_total)} (${fPct(revPct)}), net profit ${rupiah(a.estimated_profit)} vs ${rupiah(b.estimated_profit)} (${fPct(netPct)}), operating expenses ${rupiah(a.expenses_total)} vs ${rupiah(b.expenses_total)} (${fPct(expPct)}), transactions ${a.transaction_count} vs ${b.transaction_count}. Both periods have the same number of calendar days.`
      : `Tahun ini sampai ${cur.to} dibanding periode yang sama tahun lalu (${prev.from} sampai ${prev.to}): omzet ${rupiah(a.sales_total)} vs ${rupiah(b.sales_total)} (${fPct(revPct)}), estimasi laba bersih ${rupiah(a.estimated_profit)} vs ${rupiah(b.estimated_profit)} (${fPct(netPct)}), pengeluaran ${rupiah(a.expenses_total)} vs ${rupiah(b.expenses_total)} (${fPct(expPct)}), transaksi ${a.transaction_count} vs ${b.transaction_count}. Kedua periode memakai jumlah hari kalender yang sama.`;
    return { answer, facts: { intent: "yoy_compare", current: { range: cur, ...a }, previous: { range: prev, ...b }, revenue_change_pct: revPct, net_profit_change_pct: netPct } };
  }

  // C. Month with the highest net profit.
  if (/(bulan|month)/.test(q) && /(paling|tertinggi|terbaik|highest|best|top|largest|maximum|terbesar)/.test(q) && /(laba|untung|profit|pendapatan|omzet|revenue)/.test(q)) {
    const year = years[0] || null;
    const bounds = year ? yRange(year) : dataBounds(db, businessId);
    if (!bounds) return { answer: en ? "No transactions or expenses are recorded yet, so no monthly profit can be calculated." : "Belum ada transaksi atau pengeluaran tercatat, jadi laba bulanan belum bisa dihitung.", facts: { intent: "best_month", top: [] } };
    const months = monthlySummary(db, businessId, bounds.from, bounds.to);
    const withData = months.filter((m) => m.transaction_count > 0 || m.expenses > 0);
    const sorted = [...withData].sort((x, y) => y.net_profit - x.net_profit);
    if (sorted.length === 0) return { answer: en ? "No monthly data is recorded in that period." : "Belum ada data bulanan pada periode itu.", facts: { intent: "best_month", top: [] } };
    const top = sorted.slice(0, 3);
    const label = year ? yLabel(year) : en ? "in all recorded data" : "dari seluruh data tercatat";
    const answer = en
      ? `Month with the highest net profit ${label}: ${monthLabel(top[0].month, lang)} with ${rupiah(top[0].net_profit)} (revenue ${rupiah(top[0].revenue)}, expenses ${rupiah(top[0].expenses)}). Next: ${top.slice(1).map((m) => `${monthLabel(m.month, lang)} ${rupiah(m.net_profit)}`).join(", ") || "none"}.`
      : `Bulan dengan estimasi laba bersih tertinggi ${label}: ${monthLabel(top[0].month, lang)} sebesar ${rupiah(top[0].net_profit)} (omzet ${rupiah(top[0].revenue)}, pengeluaran ${rupiah(top[0].expenses)}). Berikutnya: ${top.slice(1).map((m) => `${monthLabel(m.month, lang)} ${rupiah(m.net_profit)}`).join(", ") || "tidak ada"}.`;
    return { answer, facts: { intent: "best_month", period: bounds, top } };
  }

  // D. Ingredients with the highest cost increases (from purchase prices).
  if (/(bahan|ingredient|bumbu|harga pokok|harga bahan)/.test(q) && /(naik|kenaikan|increase|rising|rise|inflasi|mahal|cost up|paling mahal)/.test(q)) {
    const year = years[0] || null;
    let bounds = year ? yRange(year) : { from: addDays(date, -365), to: date };
    let changes = ingredientCostChanges(db, businessId, bounds.from, bounds.to).filter((c) => c.first_date !== c.last_date);
    if (changes.length === 0 && !year) {
      const all = dataBounds(db, businessId);
      if (all) {
        bounds = all;
        changes = ingredientCostChanges(db, businessId, all.from, all.to).filter((c) => c.first_date !== c.last_date);
      }
    }
    const rising = changes.filter((c) => c.change_abs > 0).sort((a, b) => b.change_pct - a.change_pct).slice(0, 5);
    const label = `${bounds.from} to ${bounds.to}`;
    if (rising.length === 0) return { answer: en ? `No ingredient purchase price increases were recorded between ${label}.` : `Tidak ada kenaikan harga beli bahan yang tercatat pada ${label}.`, facts: { intent: "ingredient_cost_increase", period: bounds, items: [] } };
    const lines = rising.map((c, i) => (en ? `${i + 1}) ${c.name}: ${rupiah(c.first_cost)} to ${rupiah(c.last_cost)} per ${c.unit} (${fPct(c.change_pct)})` : `${i + 1}) ${c.name}: ${rupiah(c.first_cost)} menjadi ${rupiah(c.last_cost)} per ${c.unit} (${fPct(c.change_pct)})`)).join("; ");
    const answer = (en ? `Ingredients with the highest purchase cost increase between ${label}: ` : `Bahan dengan kenaikan harga beli tertinggi pada ${label}: `) + lines + (en ? ". Based on the first and last purchase price recorded in the period." : ". Dihitung dari harga beli pertama dan terakhir yang tercatat pada periode itu.");
    return { answer, facts: { intent: "ingredient_cost_increase", period: bounds, items: rising } };
  }

  // E. Products losing profitability (profit quantity or margin decline).
  if (/(produk|product|menu)/.test(q) && /(menurun|turun|declin|losing|kehilangan|merugi|rugi|kurang menguntungkan|less profitable|profitabilitas|profitability)/.test(q)) {
    const year = years[0] || null;
    const prev = year ? { from: `${year}-01-01`, to: `${year}-06-30` } : { from: addDays(date, -179), to: addDays(date, -90) };
    const curr = year ? { from: `${year}-07-01`, to: `${year}-12-31` } : { from: addDays(date, -89), to: date };
    const before = productMetrics(db, businessId, prev.from, prev.to);
    const after = productMetrics(db, businessId, curr.from, curr.to);
    const beforeMap = new Map(before.map((p) => [p.product_id, p]));
    const rows = [];
    for (const p of after) {
      const b = beforeMap.get(p.product_id);
      if (!b) continue;
      const profitPct = pctDelta(p.profit, b.profit);
      const qtyPct = pctDelta(p.qty, b.qty);
      const marginDrop = p.margin_pct !== null && b.margin_pct !== null ? Math.round((p.margin_pct - b.margin_pct) * 10) / 10 : null;
      const declining = p.profit < 0 || (b.profit > 0 && profitPct !== null && profitPct <= -8) || (b.qty > 0 && qtyPct !== null && qtyPct <= -10) || (marginDrop !== null && marginDrop <= -2);
      if (declining) rows.push({ ...p, previous: b, profit_change_pct: profitPct, qty_change_pct: qtyPct, margin_change_pp: marginDrop });
      beforeMap.delete(p.product_id);
    }
    rows.sort((x, y) => (x.profit - x.previous.profit) - (y.profit - y.previous.profit));
    const label = `${curr.from} to ${curr.to} vs ${prev.from} to ${prev.to}`;
    if (rows.length === 0) {
      return { answer: en ? `No product shows a clear profitability decline comparing ${label}.` : `Tidak ada produk yang menunjukkan penurunan profitabilitas yang jelas saat membandingkan ${label}.`, facts: { intent: "declining_products", previous_period: prev, current_period: curr, products: [] } };
    }
    const top = rows.slice(0, 5);
    const lines = top.map((p, i) => en
      ? `${i + 1}) ${p.name}: quantity ${b_fmt(p.qty)} vs ${b_fmt(p.previous.qty)} (${fPct(p.qty_change_pct)}), gross profit ${rupiah(p.profit)} vs ${rupiah(p.previous.profit)} (${fPct(p.profit_change_pct)})`
      : `${i + 1}) ${p.name}: jumlah terjual ${b_fmt(p.qty)} vs ${b_fmt(p.previous.qty)} (${fPct(p.qty_change_pct)}), laba kotor ${rupiah(p.profit)} vs ${rupiah(p.previous.profit)} (${fPct(p.profit_change_pct)})`).join("; ");
    const answer = (en ? `Products with declining profitability (${label}; gross profit before shared operating expenses): ` : `Produk dengan profitabilitas menurun (${label}; laba kotor sebelum biaya bersama): `) + lines + ".";
    return { answer, facts: { intent: "declining_products", previous_period: prev, current_period: curr, products: top } };
  }

  // F. Recommendations to improve profit (clearly suggestions, based on recorded data).
  if (/(apa yang|tindakan|saran|cara|tips|rekomendasi|meningkatkan|menaikkan|perbaiki|improve|increase profit|what should|what can|recommend|action|boost)/.test(q) && /(laba|profit|untung|bisnis|business|penjualan|sales|omzet)/.test(q)) {
    const from = addDays(date, -29);
    const base = summary(db, businessId, from, date);
    if (base.transaction_count === 0 && base.expenses_total === 0) {
      return { answer: en ? "There is not enough recorded data yet. Record sales and expenses first, then ask again." : "Belum cukup data tercatat. Catat penjualan dan pengeluaran dulu, lalu tanya lagi.", facts: { intent: "recommendations", have_data: false } };
    }
    const products = productMetrics(db, businessId, from, date);
    const byProfit = [...products].sort((a, b) => b.profit - a.profit);
    const best = byProfit[0] || null;
    const weak = products.filter((p) => p.revenue > 0 && (p.margin_pct === null || p.margin_pct < 25)).sort((a, b) => (a.margin_pct ?? -999) - (b.margin_pct ?? -999))[0] || null;
    const expCats = db.prepare("SELECT COALESCE(c.name, 'Tanpa kategori') AS category, SUM(e.amount) AS total FROM expenses e LEFT JOIN categories c ON c.id = e.category_id WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded' GROUP BY c.name ORDER BY total DESC").all(businessId, from, date).map((r) => ({ category: r.category, total: Number(r.total) }));
    const topExp = expCats[0] || null;
    const low = lowStock(db, businessId);
    const waste = db.prepare("SELECT p.name, p.unit, SUM(-m.qty_delta) AS qty FROM inventory_movements m JOIN products p ON p.id = m.product_id WHERE m.business_id = ? AND m.type = 'waste' AND m.business_date BETWEEN ? AND ? GROUP BY p.id ORDER BY qty DESC LIMIT 3").all(businessId, from, date).map((r) => ({ name: r.name, unit: r.unit, qty: Math.round(Number(r.qty) * 1000) / 1000 }));
    const prev30 = summary(db, businessId, addDays(date, -59), addDays(date, -30));
    const tips = [];
    if (best) tips.push(en ? `Prioritize ${best.name}: it produced the highest gross profit in the last 30 days (${rupiah(best.profit)} from ${best.qty} sold). Keep its ingredients in stock during peak hours.` : `Prioritaskan ${best.name}: laba kotor tertinggi 30 hari terakhir (${rupiah(best.profit)} dari ${best.qty} terjual). Jaga ketersediaan bahannya di jam ramai.`);
    if (weak) tips.push(en ? `Review ${weak.name}: its gross margin is ${weak.margin_pct === null ? "n/a" : `${weak.margin_pct}%`} (revenue ${rupiah(weak.revenue)}). Check the portion recipe, supplier cost, or selling price.` : `Tinjau ${weak.name}: margin kotor ${weak.margin_pct === null ? "tidak tersedia" : `${weak.margin_pct}%`} (omzet ${rupiah(weak.revenue)}). Periksa resep porsi, harga bahan, atau harga jual.`);
    if (topExp && base.expenses_total > 0) tips.push(en ? `Operating expenses in the last 30 days were ${rupiah(base.expenses_total)}; the largest category is ${topExp.category} (${rupiah(topExp.total)}). Check whether this category can be reduced or renegotiated.` : `Pengeluaran 30 hari terakhir ${rupiah(base.expenses_total)}; kategori terbesar ${topExp.category} (${rupiah(topExp.total)}). Periksa apakah pos ini bisa ditekan atau dinegosiasikan.`);
    if (low.length > 0) tips.push(en ? `${low.length} ingredient or product stock items are at or below minimum (${low.slice(0, 3).map((p) => p.name).join(", ")}). Avoid stockouts of best-selling items.` : `${low.length} bahan atau produk stoknya di bawah atau sama dengan minimum (${low.slice(0, 3).map((p) => p.name).join(", ")}). Hindari kekosongan produk laris.`);
    if (waste.length > 0) tips.push(en ? `Waste recorded in the last 30 days: ${waste.map((w) => `${w.name} ${w.qty} ${w.unit}`).join(", ")}. Smaller or more frequent purchases can reduce waste.` : `Waste 30 hari terakhir: ${waste.map((w) => `${w.name} ${w.qty} ${w.unit}`).join(", ")}. Pembelian lebih kecil dan lebih sering dapat mengurangi waste.`);
    if (prev30.transaction_count > 0 || prev30.expenses_total > 0) {
      const dPct = pctDelta(base.estimated_profit, prev30.estimated_profit);
      if (dPct !== null && dPct < 0) tips.push(en ? `Net profit in the last 30 days (${rupiah(base.estimated_profit)}) is ${fPct(dPct)} versus the previous 30 days (${rupiah(prev30.estimated_profit)}). Compare expenses and discounts between the two periods.` : `Estimasi laba 30 hari terakhir (${rupiah(base.estimated_profit)}) ${fPct(dPct)} dibanding 30 hari sebelumnya (${rupiah(prev30.estimated_profit)}). Bandingkan pengeluaran dan diskon kedua periode.`);
    }
    if (tips.length === 0) tips.push(en ? "All products show positive gross profit in the last 30 days. Keep recording sales and expenses to get sharper advice." : "Semua produk menunjukkan laba kotor positif dalam 30 hari terakhir. Tetap catat penjualan dan pengeluaran agar saran makin tepat.");
    const answer = (en ? `Suggestions based on recorded data (last 30 days, ${from} to ${date}). These are recommendations, not predictions: ` : `Saran berdasarkan data tercatat (30 hari terakhir, ${from} sampai ${date}). Ini rekomendasi, bukan ramalan: `) + tips.map((x, i) => `${i + 1}) ${x}`).join(" ") + (en ? " Actual figures: net profit last 30 days " + rupiah(base.estimated_profit) + "." : ` Angka tercatat: estimasi laba 30 hari terakhir ${rupiah(base.estimated_profit)}.`);
    return { answer, facts: { intent: "recommendations", period: { from, to: date }, base, best_product: best, weak_product: weak, top_expense: topExp, low_stock_count: low.length, waste, previous_30d_profit: prev30.estimated_profit, tips_count: tips.length } };
  }

  return null;
}

function b_fmt(v) {
  return Math.round(Number(v) * 1000) / 1000;
}

// Period for the original intents: a named year (for example "in 2025" or "last year") or
// the original short windows (today / 7 days / 30 days).
function copilotPeriod(q, date, lang) {
  const en = lang === "en";
  const ym = /\b(20\d{2})\b/.exec(q);
  let year = ym ? Number(ym[1]) : null;
  if (!year && /(tahun lalu|last year|previous year)/.test(q)) year = Number(date.slice(0, 4)) - 1;
  if (year) {
    const r = yearRange(year, date);
    const label = en ? (year === Number(date.slice(0, 4)) ? `${year} (year to date)` : `in ${year}`) : year === Number(date.slice(0, 4)) ? `${year} (sampai ${date})` : `tahun ${year}`;
    return { from: r.from, to: r.to, label, days: Math.max(1, Math.round((new Date(`${r.to}T00:00:00Z`) - new Date(`${r.from}T00:00:00Z`)) / 86400000) + 1), year };
  }
  const days = parsePeriod(q);
  return { from: addDays(date, -(days - 1)), to: date, label: periodLabel(days, lang), days, year: null };
}

export function registerInsightRoutes(router) {
  router.add(
    "GET",
    "/v1/insights",
    ({ db, session }) => {
      const businessId = requireBusiness(session);
      return { body: buildInsights(db, businessId) };
    },
    { roles: ["owner"] }
  );

  // Rule-based Copilot. Numbers come from the database. No LLM is connected.
  router.add(
    "POST",
    "/v1/copilot",
    ({ db, body, session }) => {
      const businessId = requireBusiness(session);
      const question = v.str(body.question, "Pertanyaan", { min: 2, max: 300 });
      const lang = v.enumm(body.lang || "id", "Bahasa", ["id", "en"], { optional: true }) || "id";
      const q = question.toLowerCase();
      const date = today(db, businessId);
      const P = phrases(lang);
      const note = P.note;
      let answer;
      let facts;
      const adv = answerAdvanced(db, businessId, date, q, lang);

      if (adv) {
        answer = adv.answer;
        facts = adv.facts;
      } else if (/produk|menu|terlaris|laku|paling menguntungkan|produk apa|best.?sell|most profitable product|which product/.test(q)) {
        const p = copilotPeriod(q, date, lang);
        const rows = productSales(db, businessId, p.from, p.to).sort((a, b) => b.profit - a.profit).slice(0, 3);
        if (rows.length === 0) {
          answer = P.noSalesProducts(p.days);
          facts = { period_days: p.days, products: [] };
        } else {
          answer = P.topProducts(p.label, rows);
          facts = { period_days: p.days, period: { from: p.from, to: p.to }, products: rows };
        }
      } else if (/laba|untung|keuntungan|profit|margin/.test(q)) {
        const p = copilotPeriod(q, date, lang);
        const s = summary(db, businessId, p.from, p.to);
        answer = P.profit(p.label, s);
        facts = { ...s, period_days: p.days };
      } else if (/pengeluaran|biaya|keluar|belanja|expense|spend|cost/.test(q)) {
        const p = copilotPeriod(q, date, lang);
        const from = p.from;
        const to = p.to;
        const cats = db
          .prepare(
            `SELECT COALESCE(c.name, 'Tanpa kategori') AS category, SUM(e.amount) AS total
             FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
             WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded'
             GROUP BY c.name ORDER BY total DESC`
          )
          .all(businessId, from, to)
          .map((r) => ({ category: r.category, total: Number(r.total) }));
        const total = cats.reduce((s, c) => s + c.total, 0);
        const label = p.label;
        answer = cats.length === 0 ? P.noExpenses(label) : P.expenses(label, total, cats);
        facts = { period_days: p.days, period: { from, to }, total, categories: cats };
      } else if (/bahan|stok|persediaan|habis|stock|ingredient|low/.test(q)) {
        const low = lowStock(db, businessId);
        const used = db
          .prepare(
            `SELECT p.name, p.unit, SUM(-m.qty_delta) AS used, SUM(-m.qty_delta) * p.cost_per_unit AS value
             FROM inventory_movements m JOIN products p ON p.id = m.product_id
             WHERE m.business_id = ? AND m.type = 'sale' AND m.business_date BETWEEN ? AND ?
             GROUP BY p.id ORDER BY used DESC LIMIT 5`
          )
          .all(businessId, addDays(date, -6), date)
          .map((r) => ({ name: r.name, unit: r.unit, used: Number(r.used), value: Math.round(Number(r.value)) }));
        const parts = [];
        if (used.length) parts.push(P.usedLast7(used));
        if (low.length) parts.push(P.lowStock(low));
        answer = parts.length ? parts.join(". ") + "." + P.stockTail(lang === "en") : P.noStockData(lang === "en");
        facts = { used_last_7d: used, low_stock: low };
      } else if (/harga|diskon|simulasi|naik|turun|price|discount|simulat|raise|increase|decrease/.test(q)) {
        const week = productSales(db, businessId, addDays(date, -6), date);
        answer = week.length ? P.priceHave(lang === "en") : P.priceNone(lang === "en");
        facts = { hint: "simulator", have_sales: week.length > 0 };
      } else {
        answer = P.unknown(lang === "en");
        facts = { understood: false };
      }
      audit(db, { businessId, actorUserId: session.user_id, action: "copilot.ask", entityType: "copilot", detail: { question: question.slice(0, 120), lang } });
      return { body: { answer, facts, source: "rules", lang, note } };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/simulator",
    ({ db, body, session }) => {
      const businessId = requireBusiness(session);
      const periodDays = v.int(body.period_days ?? 30, "Periode", { min: 1, max: 365 });
      const priceChange = v.num(body.price_change_pct ?? 0, "Perubahan harga jual", { min: -90, max: 500 });
      const volumeChange = v.num(body.volume_change_pct ?? 0, "Perubahan jumlah terjual", { min: -100, max: 500 });
      const costChange = v.num(body.ingredient_cost_change_pct ?? 0, "Perubahan harga bahan", { min: -100, max: 500 });
      const discount = v.num(body.discount_pct ?? 0, "Diskon", { min: 0, max: 90 });
      const date = today(db, businessId);
      const from = addDays(date, -periodDays);
      const rows = productSales(db, businessId, from, date);
      const base = summary(db, businessId, from, date);
      let projRevenue = 0;
      let projCogs = 0;
      let newUnits = 0;
      let contribution = 0;
      for (const r of rows) {
        const unitPrice = r.qty > 0 ? r.revenue / r.qty : 0;
        const unitHpp = r.qty > 0 ? r.cogs / r.qty : 0;
        const np = unitPrice * (1 + priceChange / 100) * (1 - discount / 100);
        const nh = unitHpp * (1 + costChange / 100);
        const nq = r.qty * (1 + volumeChange / 100);
        projRevenue += np * nq;
        projCogs += nh * nq;
        newUnits += nq;
        contribution += (np - nh) * nq;
      }
      // Recorded expenses in the period are treated as fixed costs for break-even.
      const fixedCosts = base.expenses_total;
      const avgContribution = newUnits > 0 ? contribution / newUnits : 0;
      const breakEvenUnits = avgContribution > 0 ? fixedCosts / avgContribution : null;
      return {
        body: {
          assumptions: {
            period_days: periodDays,
            price_change_pct: priceChange,
            volume_change_pct: volumeChange,
            ingredient_cost_change_pct: costChange,
            discount_pct: discount,
            note_key: "simulator.assumption_note",
            note: "Simulasi memakai rata-rata penjualan periode ini. Pengeluaran tercatat dianggap biaya tetap. Hasil adalah perkiraan, bukan janji.",
          },
          base: { revenue: base.sales_total, cogs: base.cogs_total, gross_profit: base.gross_profit, expenses: base.expenses_total, estimated_profit: base.estimated_profit, units: rows.reduce((s, r) => s + r.qty, 0) },
          scenario: { revenue: roundRupiah(projRevenue), cogs: roundRupiah(projCogs), gross_profit: roundRupiah(projRevenue - projCogs), estimated_profit: roundRupiah(projRevenue - projCogs - fixedCosts), units: Math.round(newUnits * 100) / 100 },
          delta: { revenue: roundRupiah(projRevenue - base.sales_total), estimated_profit: roundRupiah(projRevenue - projCogs - fixedCosts - base.estimated_profit) },
          break_even: {
            units_for_period: breakEvenUnits === null ? null : Math.round(breakEvenUnits * 100) / 100,
            units_per_day: breakEvenUnits === null ? null : Math.round((breakEvenUnits / periodDays) * 100) / 100,
            contribution_per_unit: Math.round(avgContribution),
            note_key: breakEvenUnits === null ? "simulator.break_even_none" : "simulator.break_even_note",
            note: breakEvenUnits === null ? "Kontribusi per unit tidak positif. Kenaikan harga atau pengurangan biaya diperlukan." : "Jumlah unit yang harus terjual agar menutup pengeluaran tercatat.",
          },
        },
      };
    },
    { roles: ["owner"] }
  );

  function deadStock(db, businessId) {
    const date = today(db, businessId);
    const since = addDays(date, -13);
    const soldRecently = new Set(db.prepare("SELECT DISTINCT ti.product_id FROM transaction_items ti JOIN transactions t ON t.id = ti.transaction_id WHERE t.business_id = ? AND t.business_date >= ? AND t.status = 'completed'").all(businessId, since).map((r) => r.product_id));
    const slowProducts = db
      .prepare("SELECT id, name, unit, price, fixed_hpp, track_stock FROM products WHERE business_id = ? AND kind = 'product' AND active = 1")
      .all(businessId)
      .filter((p) => !soldRecently.has(p.id));
    const slow = slowProducts.map((p) => {
      const stock = stockOnHand(db, businessId, p.id);
      return { type: p.track_stock ? "stock" : "slow_product", product_id: p.id, name: p.name, unit: p.unit, days_without_sale: 14, stock, suggestion: p.track_stock ? "Buat bundling dengan produk laris atau beri potongan harga terbatas." : "Tampilkan di menu utama, buat bundling dengan produk laris, atau pertimbangkan untuk diarsipkan." };
    });
    const lots = expiringLots(db, businessId, 7, date).map((l) => {
      const value = Math.round(l.qty * (db.prepare("SELECT cost_per_unit FROM products WHERE id = ?").get(l.product_id)?.cost_per_unit || 0));
      return { type: "expiring_lot", product_id: l.product_id, name: l.name, qty: l.qty, unit: l.unit, expires_at: l.expires_at, days_left: l.days_left, value_at_risk: value, suggestion: "Pakai bahan ini lebih dulu hari ini. Jika tidak terpakai, catat sebagai waste agar laba tidak salah." };
    });
    const slowIngredients = db
      .prepare(
        `SELECT p.id, p.name, p.unit, p.cost_per_unit,
                COALESCE((SELECT SUM(qty_delta) FROM inventory_movements m WHERE m.product_id = p.id AND m.business_id = p.business_id), 0) AS stock
         FROM products p WHERE p.business_id = ? AND p.kind = 'ingredient' AND p.active = 1`
      )
      .all(businessId)
      .map((r) => ({ ...r, stock: Number(r.stock) }))
      .filter((p) => p.stock > 0 && !db.prepare("SELECT 1 FROM inventory_movements m WHERE m.business_id = ? AND m.product_id = ? AND m.type = 'sale' AND m.business_date >= ? LIMIT 1").get(businessId, p.id, since))
      .map((p) => ({ type: "slow_ingredient", product_id: p.id, name: p.name, unit: p.unit, stock: p.stock, value_at_risk: Math.round(p.stock * p.cost_per_unit), suggestion: "Cari resep alternatif yang memakai bahan ini, atau kecilkan jumlah pembelian berikutnya." }));
    return { date, slow_moving_products: slow, expiring_lots: lots, slow_ingredients: slowIngredients };
  }

  router.add(
    "GET",
    "/v1/insights/dead-stock",
    ({ db, session }) => {
      const businessId = requireBusiness(session);
      return { body: deadStock(db, businessId) };
    },
    { roles: ["owner"] }
  );

  router.add(
    "POST",
    "/v1/insights/feedback",
    ({ db, body, session }) => {
      const businessId = requireBusiness(session);
      const insightId = v.str(body.insight_id, "ID insight", { max: 80 });
      const result = v.enumm(body.result, "Hasil", ["done", "dismissed", "helpful", "not_helpful"]);
      audit(db, { businessId, actorUserId: session.user_id, action: "insight.feedback", entityType: "insight", entityId: insightId, detail: { result } });
      return { body: { ok: true } };
    },
    { roles: ["owner"] }
  );
}
