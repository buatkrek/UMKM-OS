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

      if (/produk|menu|terlaris|laku|paling menguntungkan|produk apa|best.?sell|most profitable product|which product/.test(q)) {
        const days = parsePeriod(q);
        const rows = productSales(db, businessId, addDays(date, -(days - 1)), date).sort((a, b) => b.profit - a.profit).slice(0, 3);
        if (rows.length === 0) {
          answer = P.noSalesProducts(days);
          facts = { period_days: days, products: [] };
        } else {
          answer = P.topProducts(periodLabel(days, lang), rows);
          facts = { period_days: days, products: rows };
        }
      } else if (/laba|untung|keuntungan|profit|margin/.test(q)) {
        const days = parsePeriod(q);
        const from = addDays(date, -(days - 1));
        const s = summary(db, businessId, from, date);
        answer = P.profit(periodLabel(days, lang), s);
        facts = s;
      } else if (/pengeluaran|biaya|keluar|belanja|expense|spend|cost/.test(q)) {
        const days = parsePeriod(q);
        const from = addDays(date, -(days - 1));
        const cats = db
          .prepare(
            `SELECT COALESCE(c.name, 'Tanpa kategori') AS category, SUM(e.amount) AS total
             FROM expenses e LEFT JOIN categories c ON c.id = e.category_id
             WHERE e.business_id = ? AND e.business_date BETWEEN ? AND ? AND e.status = 'recorded'
             GROUP BY c.name ORDER BY total DESC`
          )
          .all(businessId, from, date)
          .map((r) => ({ category: r.category, total: Number(r.total) }));
        const total = cats.reduce((s, c) => s + c.total, 0);
        const label = periodLabel(days, lang);
        answer = cats.length === 0 ? P.noExpenses(label) : P.expenses(label, total, cats);
        facts = { period_days: days, total, categories: cats };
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
