import test from "node:test";
import assert from "node:assert/strict";
import { inflateRawSync } from "node:zlib";
import { startTestServer, api, createOwner } from "./helpers.js";

// ----- Minimal ZIP reader for test assertions (supports stored + deflate, UTF-8 names) -----
function unzip(buf) {
  let eocd = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 70000); i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  assert.ok(eocd >= 0, "zip end record exists");
  const count = buf.readUInt16LE(eocd + 10);
  let pos = buf.readUInt32LE(eocd + 16);
  const files = new Map();
  for (let n = 0; n < count; n += 1) {
    assert.equal(buf.readUInt32LE(pos), 0x02014b50, "central directory header");
    const method = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString("utf8");
    const lNameLen = buf.readUInt16LE(localOffset + 26);
    const lExtraLen = buf.readUInt16LE(localOffset + 28);
    const dataStart = localOffset + 30 + lNameLen + lExtraLen;
    const raw = buf.subarray(dataStart, dataStart + compSize);
    files.set(name, method === 8 ? inflateRawSync(raw) : Buffer.from(raw));
    pos += 46 + nameLen + extraLen + commentLen;
  }
  return files;
}

async function getBinary(base, path, token) {
  const res = await fetch(base + path, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
  const buf = Buffer.from(await res.arrayBuffer());
  return { status: res.status, buf, headers: res.headers };
}

function sheetNames(files) {
  const wb = files.get("xl/workbook.xml").toString("utf8");
  return [...wb.matchAll(/<sheet name="([^"]+)"/g)].map((m) => m[1]);
}
function sheetXml(files, index) {
  return files.get(`xl/worksheets/sheet${index + 1}.xml`).toString("utf8");
}
function findSheet(files, name) {
  const names = sheetNames(files);
  const idx = names.indexOf(name);
  assert.ok(idx >= 0, `sheet "${name}" exists (found: ${names.join(", ")})`);
  return sheetXml(files, idx);
}
function headersOf(xml) {
  return [...xml.matchAll(/<c r="[A-Z]+4"[^>]*t="inlineStr"><is><t[^>]*>([^<]*)<\/t><\/is><\/c>/g)].map((m) => m[1]);
}
function unesc(s) {
  return s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"');
}

// Builds a business with ingredients, recipe product, sales in two ranges, expenses, and a second business.
async function setup() {
  const server = await startTestServer();
  const { base, db } = server;
  const owner = await createOwner(base, { phone: "081111111111", name: "Owner Export", business: "Kedai Ekspor" });
  const token = owner.token;

  const cat = (await api(base, "POST", "/v1/categories", { token, body: { name: "Makanan Utama", kind: "product" } })).json.category;
  const expCat = (await api(base, "POST", "/v1/categories", { token, body: { name: "Operasional", kind: "expense" } })).json.category;
  const ing = (await api(base, "POST", "/v1/ingredients", { token, body: { name: "Beras", unit: "g", cost_per_unit: 10, min_stock: 100 } })).json.product;
  const ing2 = (await api(base, "POST", "/v1/ingredients", { token, body: { name: "Ayam", unit: "g", cost_per_unit: 30, min_stock: 100 } })).json.product;
  const p1 = (await api(base, "POST", "/v1/products", { token, body: { name: "Nasi Ayam", price: 20000, unit: "porsi", category_id: cat.id } })).json.product;
  const p2 = (await api(base, "POST", "/v1/products", { token, body: { name: "Es Teh", price: 5000, unit: "gelas", fixed_hpp: 1500 } })).json.product;
  await api(base, "PUT", `/v1/products/${p1.id}/recipe`, { token, body: { yield_qty: 1, waste_pct: 0, items: [{ ingredient_id: ing.id, qty: 100 }, { ingredient_id: ing2.id, qty: 100 }] } });
  // HPP of Nasi Ayam now = 100*10 + 100*30 = 4000. Purchase to add stock.
  await api(base, "POST", "/v1/inventory/purchases", { token, body: { product_id: ing.id, qty: 10000, total_cost: 100000, business_date: "2026-01-02" } });
  await api(base, "POST", "/v1/inventory/purchases", { token, body: { product_id: ing2.id, qty: 10000, total_cost: 300000, business_date: "2026-01-02" } });

  const sell = async (date, items, opts = {}) => {
    const subtotal = items.reduce((s, [p, q]) => s + p.price * q, 0);
    const r = await api(base, "POST", "/v1/sales", {
      token,
      body: { business_date: date, payment_method: opts.method || "cash", amount_paid: opts.method === "unpaid" ? 0 : subtotal + (opts.paidExtra || 0), discount_total: opts.discount || 0, items: items.map(([p, q]) => ({ product_id: p.id, qty: q })) },
    });
    assert.equal(r.status, 201, r.text);
    return r.json.transaction;
  };
  // Period A: Q1 2026
  await sell("2026-01-10", [[p1, 2], [p2, 3]]);
  await sell("2026-02-05", [[p1, 1]], { discount: 2000 });
  await sell("2026-03-31", [[p2, 4]], { method: "qris" });
  await sell("2026-03-15", [[p1, 1]], { method: "unpaid" });
  // Period B (previous / year ago): 2025 Q1
  await sell("2025-01-15", [[p1, 1]]);
  await sell("2025-02-10", [[p2, 2]]);
  // Today's sale, then void it (excluded from analytics and export)
  const me = (await api(base, "GET", "/v1/auth/me", { token })).json;
  const todayTx = await sell(me.today, [[p1, 1]]);
  const voided = await api(base, "POST", `/v1/sales/${todayTx.id}/void`, { token, body: { reason: "Salah catat" } });
  assert.equal(voided.status, 200);

  // Expense in period A + a voided same-day expense (excluded)
  await api(base, "POST", "/v1/expenses", { token, body: { amount: 50000, business_date: "2026-01-20", category_id: expCat.id, note: "Gas", paid_from: "till" } });
  const todayExp = (await api(base, "POST", "/v1/expenses", { token, body: { amount: 9999, business_date: me.today, note: "Batal" } })).json.expense;
  await api(base, "POST", `/v1/expenses/${todayExp.id}/void`, { token, body: { reason: "Dobel catat" } });

  // After the sales, change the ingredient cost (purchase at higher price). Historical HPP must stay 4000.
  await api(base, "POST", "/v1/inventory/purchases", { token, body: { product_id: ing.id, qty: 10000, total_cost: 2000000, business_date: "2026-04-01" } });

  // Second business for isolation
  const other = await createOwner(base, { phone: "082222222222", name: "Owner Lain", business: "Warung Lain" });
  const otherProd = (await api(base, "POST", "/v1/products", { token: other.token, body: { name: "Rahasia Lain", price: 99000, unit: "porsi", fixed_hpp: 1000 } })).json.product;
  const otherSale = await api(base, "POST", "/v1/sales", { token: other.token, body: { business_date: "2026-02-02", payment_method: "cash", amount_paid: 99000, items: [{ product_id: otherProd.id, qty: 1 }] } });
  assert.equal(otherSale.status, 201);

  return { ...server, token, other, p1, p2, ing, ing2, owner, todayTx };
}

test("analytics Excel export: custom range with comparison has the required sheets, columns, and matching totals", async () => {
  const s = await setup();
  try {
    const query = "period=custom&from=2026-01-01&to=2026-03-31&compare=year_ago";
    const report = (await api(s.base, "GET", `/v1/analytics/report?${query}`, { token: s.token })).json;
    const res = await getBinary(s.base, `/v1/analytics/export.xlsx?${query}`, s.token);
    assert.equal(res.status, 200);
    assert.match(res.headers.get("content-type"), /spreadsheetml\.sheet/);
    assert.match(res.headers.get("content-disposition"), /UMKM-OS-Analytics-2026-01-01-to-2026-03-31-vs-2025-01-01-to-2025-03-31\.xlsx/);
    assert.equal(res.buf.subarray(0, 2).toString("latin1"), "PK");

    const files = unzip(res.buf);
    for (const part of ["[Content_Types].xml", "_rels/.rels", "xl/workbook.xml", "xl/_rels/workbook.xml.rels", "xl/styles.xml", "docProps/core.xml", "docProps/app.xml"]) {
      assert.ok(files.has(part), `workbook part ${part}`);
    }
    const names = sheetNames(files);
    assert.deepEqual(names, ["Executive Summary", "Daily Breakdown", "Transactions", "Sales Items", "Expenses", "Product Performance", "Period Comparison"]);

    const exec = findSheet(files, "Executive Summary");
    assert.match(exec, /<pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"\/>/);
    assert.match(exec, /<autoFilter|<mergeCells/); // structure present
    assert.ok(exec.includes("Financial Analytics — Executive Summary"));
    assert.ok(exec.includes("2026-01-01 to 2026-03-31"));
    assert.ok(exec.includes("2025-01-01 to 2025-03-31"));
    assert.ok(exec.includes("Export Timestamp (UTC)"));
    // Key totals equal the Analytics report (backend-calculated).
    assert.ok(exec.includes(`<v>${report.summary.revenue}</v>`), "revenue value in workbook");
    assert.ok(exec.includes(`<v>${report.summary.cogs}</v>`), "cogs value in workbook");
    assert.ok(exec.includes(`<v>${report.summary.net_profit}</v>`), "net profit value in workbook");
    assert.ok(exec.includes(`<v>${report.summary.transaction_count}</v>`), "transaction count in workbook");
    assert.ok(exec.includes(`<v>${report.summary.operating_expenses}</v>`), "expenses in workbook");

    // Daily Breakdown columns + frozen header + filter
    const daily = findSheet(files, "Daily Breakdown");
    assert.deepEqual(headersOf(daily), ["Date", "Revenue", "COGS", "Gross Profit", "Expenses", "Net Profit", "Transactions", "Profit Margin"]);
    assert.match(daily, /<autoFilter ref="A4:H/);
    assert.match(daily, /<pane ySplit="4"/);
    assert.ok(daily.includes("Total"));
    // Only days with data: 5 days in period A (10 Jan, 20 Jan expense, 5 Feb, 15 Mar, 31 Mar)
    const dailyTotalCells = (daily.match(/<row /g) || []).length;
    assert.equal(dailyTotalCells, 2 + 1 + 5 + 1 + 4); // title+subtitle, header, 5 data, total, 4 notes
    // Totals in the daily total row match summary
    assert.ok(daily.includes(`<v>${report.summary.revenue}</v>`));

    // Transactions
    const tx = findSheet(files, "Transactions");
    assert.deepEqual(headersOf(tx), ["Transaction ID", "Date", "Transaction No", "Payment Method", "Status", "Payment Status", "Subtotal", "Discount", "Total", "Amount Paid", "Change", "Cashier", "Note"]);
    assert.match(tx, /<autoFilter ref="A4:M/);
    assert.ok(tx.includes("TRX-20260110-0001"));
    assert.ok(tx.includes("Unpaid"));
    assert.ok(tx.includes("Paid"));
    assert.ok(tx.includes("QRIS"));
    assert.ok(!tx.includes("Salah catat"), "voided transaction note is not exported");

    // Sales Items: historical HPP snapshot (4000) is used, not the later ingredient price update (HPP would be 12000 now)
    const items = findSheet(files, "Sales Items");
    assert.deepEqual(headersOf(items), ["Date", "Transaction No", "Product", "Quantity", "Selling Price", "Line Discount", "Historical HPP (unit)", "COGS", "Revenue", "Gross Profit"]);
    assert.ok(items.includes("<v>4000</v>"), "historical HPP 4000 present");
    assert.ok(!items.includes("<v>12000</v>"), "current recalculated HPP not used");
    assert.ok(items.includes("Nasi Ayam"));
    assert.ok(items.includes("Es Teh"));
    assert.ok(items.includes("before transaction-level discounts"));
    // line count = 2 + 1 + 4 + 1 = 8
    const itemLineCount = (items.match(/<row /g) || []).length;
    assert.equal(itemLineCount, 2 + 1 + 5 + 1 + 4, `rows=${itemLineCount}`); // title+subtitle, header, 5 lines, total, 4 notes

    // Expenses
    const exp = findSheet(files, "Expenses");
    assert.deepEqual(headersOf(exp), ["Date", "Category", "Description", "Amount", "Paid From", "Status"]);
    assert.ok(exp.includes("Gas"));
    assert.ok(exp.includes("Operasional"));
    assert.ok(!exp.includes("Dobel catat"), "voided expense excluded");
    assert.ok(exp.includes("<v>50000</v>"));

    // Product Performance
    const perf = findSheet(files, "Product Performance");
    assert.deepEqual(headersOf(perf), ["Rank", "Product", "Quantity Sold", "Revenue", "HPP", "Gross Profit", "Profit Contribution", "Revenue Share", "Sales Performance"]);
    assert.ok(perf.includes("Nasi Ayam"));
    assert.ok(perf.includes("Es Teh"));
    assert.ok(perf.includes("Profit Contribution"));
    // Es Teh: 7 sold, revenue 35000, HPP 10500, gross 24500; Nasi Ayam: 4 sold, revenue 80000, cogs 16000, gross 64000
    assert.ok(perf.includes("<v>64000</v>"));
    assert.ok(perf.includes("<v>24500</v>"));

    // Period Comparison
    const cmp = findSheet(files, "Period Comparison");
    assert.deepEqual(headersOf(cmp), ["Metric", "Current Period", "Comparison Period", "Difference", "Change (%)"]);
    assert.ok(cmp.includes("Revenue"));
    assert.ok(cmp.includes("Net Profit"));
    assert.ok(cmp.includes("2026-01-01 to 2026-03-31"));
    assert.ok(cmp.includes("2025-01-01 to 2025-03-31"));

    // Styles: currency, percent, date number formats and frozen panes exist
    const styles = files.get("xl/styles.xml").toString("utf8");
    assert.ok(styles.includes('formatCode="&quot;Rp&quot;#,##0;[Red]-&quot;Rp&quot;#,##0"'));
    assert.ok(styles.includes('formatCode="0.0%"'));
    assert.ok(styles.includes('formatCode="yyyy-mm-dd"'));

    // Cross-check against the database and the report endpoint
    assert.equal(report.summary.cogs, 2 * 4000 + 1 * 4000 + 4 * 1500 + 1 * 4000 + 3 * 1500);
  } finally {
    await s.close();
  }
});

test("analytics Excel export: month, quarter, and year periods use the same ranges as the Analytics report", async () => {
  const s = await setup();
  try {
    const queries = [
      "period=month&date=2026-03-15&compare=previous",
      "period=quarter&date=2026-02-10&compare=previous",
      "period=year&date=2026-03-10&compare=year_ago",
      "period=custom&from=2026-01-01&to=2026-01-31&compare=custom&from_b=2025-01-01&to_b=2025-01-31",
    ];
    for (const query of queries) {
      const report = (await api(s.base, "GET", `/v1/analytics/report?${query}`, { token: s.token })).json;
      // The export must use exactly the ranges the Analytics report resolves (single source of truth).
      const ranges = [report.period_a.from, report.period_a.to, report.period_b.from, report.period_b.to];
      const res = await getBinary(s.base, `/v1/analytics/export.xlsx?${query}`, s.token);
      assert.equal(res.status, 200, query);
      const files = unzip(res.buf);
      const exec = findSheet(files, "Executive Summary");
      assert.ok(exec.includes(`${ranges[0]} to ${ranges[1]}`), `period A range in ${query}`);
      assert.ok(exec.includes(`${ranges[2]} to ${ranges[3]}`), `period B range in ${query}`);
      assert.ok(exec.includes(`<v>${report.summary.revenue}</v>`), `revenue matches report for ${query}`);
      assert.ok(exec.includes(`<v>${report.summary.net_profit}</v>`), `net profit matches report for ${query}`);
      assert.ok(res.headers.get("content-disposition").includes(`UMKM-OS-Analytics-${ranges[0]}-to-${ranges[1]}-vs-${ranges[2]}-to-${ranges[3]}.xlsx`), query);
    }
  } finally {
    await s.close();
  }
});

test("analytics Excel export: empty period returns an Executive Summary with zeros and labelled missing data", async () => {
  const s = await setup();
  try {
    const res = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2024-01-01&to=2024-01-31&compare=year_ago", s.token);
    assert.equal(res.status, 200);
    const files = unzip(res.buf);
    assert.deepEqual(sheetNames(files), ["Executive Summary", "Period Comparison"]);
    const exec = findSheet(files, "Executive Summary");
    assert.ok(exec.includes("No completed transactions or recorded expenses exist in the selected period"));
    assert.ok(exec.includes("<v>0</v>"));
    const cmp = findSheet(files, "Period Comparison");
    assert.ok(cmp.includes("No data was recorded in the current period"));
    assert.ok(cmp.includes("n/a"));
  } finally {
    await s.close();
  }
});

test("analytics Excel export: business isolation, owner-only access, and validation", async () => {
  const s = await setup();
  try {
    // Other owner's export must not include the first business data, and its own data is present.
    const res = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2026-01-01&to=2026-03-31&compare=previous", s.other.token);
    assert.equal(res.status, 200);
    const files = unzip(res.buf);
    const all = [...files.values()].map((b) => b.toString("utf8")).join("\n");
    assert.ok(!all.includes("Nasi Ayam"), "other business products are not leaked");
    assert.ok(!all.includes("Kedai Ekspor"), "other business name is not leaked");
    assert.ok(all.includes("Rahasia Lain"));
    assert.ok(all.includes("Warung Lain"));

    // First business export must not contain the other business data.
    const res2 = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2026-01-01&to=2026-03-31&compare=previous", s.token);
    const all2 = [...unzip(res2.buf).values()].map((b) => b.toString("utf8")).join("\n");
    assert.ok(!all2.includes("Rahasia Lain"));

    // Cashier cannot export (403). Create a cashier by adding an existing registered user.
    await api(s.base, "POST", "/v1/auth/register", { body: { phone: "083333333333", name: "Kasir", pin: "4321" } });
    const add = await api(s.base, "POST", "/v1/business/members", { token: s.token, body: { name: "Kasir", phone: "083333333333", pin: "4321", role: "cashier" } });
    assert.equal(add.status, 201);
    const cashier = (await api(s.base, "POST", "/v1/auth/login", { body: { phone: "083333333333", pin: "4321" } })).json;
    const forbidden = await getBinary(s.base, "/v1/analytics/export.xlsx?period=month", cashier.token);
    assert.equal(forbidden.status, 403);

    // Unauthenticated request is rejected.
    const anon = await getBinary(s.base, "/v1/analytics/export.xlsx?period=month");
    assert.equal(anon.status, 401);

    // Invalid filter combinations return 400 (JSON error, not a workbook).
    const bad1 = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2026-03-31&to=2026-01-01", s.token);
    assert.equal(bad1.status, 400);
    const bad2 = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2025-01-01&to=2026-03-31", s.token);
    assert.equal(bad2.status, 400);
    const bad3 = await getBinary(s.base, "/v1/analytics/export.xlsx?period=week&compare=custom&from_b=2026-02-01", s.token);
    assert.equal(bad3.status, 400);
  } finally {
    await s.close();
  }
});

test("analytics Excel export: large export (full year, 365 days) builds correctly", async () => {
  const s = await setup();
  try {
    const res = await getBinary(s.base, "/v1/analytics/export.xlsx?period=custom&from=2025-01-01&to=2025-12-31&compare=previous", s.token);
    assert.equal(res.status, 200);
    const files = unzip(res.buf);
    assert.ok(res.buf.length > 1000);
    const names = sheetNames(files);
    assert.ok(names.includes("Executive Summary"));
    const report = (await api(s.base, "GET", "/v1/analytics/report?period=custom&from=2025-01-01&to=2025-12-31&compare=previous", { token: s.token })).json;
    const cmp = findSheet(files, "Period Comparison");
    assert.ok(cmp.includes("2025-01-01 to 2025-12-31"));
    assert.ok(cmp.includes(`${report.period_b.from} to ${report.period_b.to}`));
    // Every XML part starts with an XML declaration and is non-empty
    for (const [name, data] of files) {
      if (name.endsWith(".xml") || name.endsWith(".rels")) {
        assert.ok(data.toString("utf8").startsWith("<?xml"), `${name} has XML declaration`);
      }
    }
    // A 2025 export contains the 2025 sales and not the 2026 ones in Transactions
    const tx = findSheet(files, "Transactions");
    assert.ok(tx.includes("TRX-20250115-0001"));
    assert.ok(!tx.includes("TRX-20260110-0001"));
    // Sales items use historical HPP snapshot 4000 in 2025 as well
    const items = findSheet(files, "Sales Items");
    assert.ok(items.includes("<v>4000</v>"));
  } finally {
    await s.close();
  }
});
