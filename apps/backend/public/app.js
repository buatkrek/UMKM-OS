const $ = (id) => document.getElementById(id);
const view = () => $("view");

const S = {
  token: localStorage.getItem("umkm_token"),
  me: null,
  view: "home",
  authMode: "login",
  catatTab: "jual",
  produkTab: "produk",
  period: 7,
  products: [],
  ingredients: [],
  categories: [],
  expenseCats: [],
  inventory: [],
  cart: [],
  lastSale: null,
  formProduct: null,
  recipeOpen: null,
  recipeForm: null,
  ingredientForm: null,
  purchaseFor: null,
  report: null,
  insights: [],
  deadStock: null,
  copilotAnswer: null,
  simInputs: null,
  simResult: null,
  closingPreview: null,
  closings: [],
  members: [],
};

const UNITS = ["porsi", "gelas", "pcs", "botol", "bungkus", "buah", "potong", "butir", "lembar", "g", "kg", "ml", "l"];
const METHOD_LABEL = { cash: "Tunai", qris: "QRIS", transfer: "Transfer", other: "Lainnya", unpaid: "Belum bayar" };
const ROLE_LABEL = { owner: "Pemilik", cashier: "Kasir" };
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M10 21v-6h4v6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="17" cy="20" r="1.4"/><path d="M3 4h2l2.4 11h10.2L20 7H6"/>',
  box: '<path d="M12 3 3 7.5v9L12 21l9-4.5v-9z"/><path d="M3 7.5 12 12l9-4.5"/><path d="M12 12v9"/>',
  chart: '<path d="M3 20h18"/><path d="M7 20v-9"/><path d="M12 20V5"/><path d="M17 20v-6"/>',
  store: '<path d="M3.5 9h17l-1.4-4.5h-14.2z"/><path d="M5 9v11h14V9"/><path d="M9.5 20v-5.5h5V20"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 17l5-5-5-5"/><path d="M15 12H4"/>',
  wallet: '<path d="M4 7.5A2.5 2.5 0 0 1 6.5 5H18v3.5"/><rect x="3" y="8.5" width="18" height="12" rx="2.5"/><circle cx="16.5" cy="14.5" r="1.1" fill="currentColor" stroke="none"/>',
  receipt: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2z"/><path d="M9 8h6M9 12h6M9 16h3"/>',
  coins: '<ellipse cx="12" cy="6" rx="7" ry="3"/><path d="M5 6v6c0 1.7 3.1 3 7 3s7-1.3 7-3V6"/><path d="M5 12v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  banknote: '<rect x="3" y="6" width="18" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6.5 9.5h.01M17.5 14.5h.01"/>',
  qr: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2v2h-2zM18 14h2v2h-2zM14 18h2v2h-2zM18 18h2v2h-2z"/>',
  transfer: '<path d="M4 8h15"/><path d="m15 4 4 4-4 4"/><path d="M20 16H5"/><path d="m9 12-4 4 4 4"/>',
  more: '<circle cx="5" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="12" cy="12" r="1.2" fill="currentColor" stroke="none"/><circle cx="19" cy="12" r="1.2" fill="currentColor" stroke="none"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trendUp: '<path d="M3 17l6-6 4 4 7-7"/><path d="M15 8h5v5"/>',
  trendDown: '<path d="M3 7l6 6 4-4 7 7"/><path d="M15 16h5v-5"/>',
  alert: '<path d="M12 3.5 2.8 20h18.4z"/><path d="M12 9.5v4.5"/><path d="M12 17h.01"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6"/><path d="M12 7.5h.01"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16.5 9.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  archive: '<path d="M4 7h16v3H4z"/><path d="M6 10v10h12V10"/><path d="M10 14h4"/>',
  download: '<path d="M12 4v11"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M4 20h16"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/><path d="M8 9.5h8M8 12.5h5"/>',
  flask: '<path d="M9 3h6"/><path d="M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3"/><path d="M7.5 15h9"/>',
  sparkles: '<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 16l.7 2.1L22 19l-2.3.7L19 22l-.7-2.3L16 19l2.3-.7z"/>',
  trash: '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="M6 7l1 13h10l1-13"/>',
  scale: '<path d="M12 3v18M5 7h14"/><path d="m5 7-3 7h6zM19 7l-3 7h6z"/><path d="M8 21h8"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5a3.5 3.5 0 0 1 0 6.5"/><path d="M18 14.5a6 6 0 0 1 3.5 5.5"/>',
  lock: '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v2"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/>',
  arrowRight: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.3-5.7"/><path d="M20 4v5h-5"/>',
  shield: '<path d="M12 3 4.5 6v6c0 4.5 3.2 7.7 7.5 9 4.3-1.3 7.5-4.5 7.5-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
};

function icon(name, cls = "") {
  return `<svg class="ic ${cls}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ""}</svg>`;
}
function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function rp(n) {
  return "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
}
function fmtDate(iso) {
  if (!iso) return "-";
  const parts = String(iso).slice(0, 10).split("-").map(Number);
  if (parts.length !== 3 || !parts[0]) return String(iso);
  return `${parts[2]} ${MONTHS[parts[1] - 1] || parts[1]} ${parts[0]}`;
}
function initials(name) {
  const words = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (!words.length) return "?";
  return words.slice(0, 2).map((w) => w[0]).join("").toUpperCase();
}
function addDays(dateStr, n) {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function numVal(id) {
  const el = $(id);
  if (!el || el.value === "") return 0;
  return Number(el.value);
}
let toastTimer = null;
function toast(msg) {
  const t = $("toast");
  t.innerHTML = `${icon("checkCircle")}<span>${esc(msg)}</span>`;
  t.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add("hidden"), 2800);
}
function on(id, ev, fn) {
  const el = $(id);
  if (el) el.addEventListener(ev, fn);
}
function each(sel, ev, fn) {
  document.querySelectorAll(sel).forEach((el) => el.addEventListener(ev, (e) => fn(e, el)));
}
function uid() {
  if (globalThis.crypto && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return "c-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}
function options(list, selected) {
  return list.map((u) => `<option value="${esc(u)}" ${u === selected ? "selected" : ""}>${esc(u)}</option>`).join("");
}
function methodIcon(m) {
  if (m === "cash") return "banknote";
  if (m === "qris") return "qr";
  if (m === "transfer") return "transfer";
  if (m === "unpaid") return "clock";
  return "more";
}

async function api(method, path, body) {
  const headers = {};
  if (S.token) headers.Authorization = `Bearer ${S.token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  if (res.status === 401 && S.token) {
    clearSession();
    renderAuth();
    throw new Error("Sesi berakhir. Silakan masuk lagi.");
  }
  if (!res.ok) {
    const data = isJson ? await res.json() : null;
    throw new Error((data && data.error && data.error.message) || `Permintaan gagal (${res.status}).`);
  }
  return isJson ? res.json() : res;
}

function setSession(token) {
  S.token = token;
  localStorage.setItem("umkm_token", token);
}
function clearSession() {
  S.token = null;
  S.me = null;
  localStorage.removeItem("umkm_token");
}
function showChrome(show) {
  $("topbar").classList.toggle("hidden", !show);
  $("bottomnav").classList.toggle("hidden", !show);
  if (show && S.me && S.me.business) {
    $("bizName").textContent = S.me.business.name;
    $("bizMeta").textContent = `${ROLE_LABEL[S.me.role] || ""} · ${fmtDate(S.me.today)}`;
  }
}
function setActiveNav(name) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    const active = b.dataset.nav === name;
    b.classList.toggle("active", active);
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
}

/* ---------- Shared view states ---------- */

function loadingView() {
  view().innerHTML = `<div class="skeleton-wrap" aria-busy="true" aria-label="Memuat data">
    <div class="sk sk-hero"></div>
    <div class="sk sk-card"></div>
    <div class="sk sk-card"></div>
  </div>`;
}
function errorView(err, retry) {
  view().innerHTML = `<div class="card state-card">
    <span class="state-ic">${icon("alert")}</span>
    <h3>Gagal memuat data</h3>
    <p>${esc(err && err.message ? err.message : "Terjadi kesalahan.")}</p>
    <button class="btn primary" type="button" id="retryBtn">${icon("refresh")} Coba lagi</button>
  </div>`;
  on("retryBtn", "click", retry);
}
function emptyState(icName, title, text, actionHtml = "") {
  return `<div class="empty">
    <span class="empty-ic">${icon(icName)}</span>
    <h3>${esc(title)}</h3>
    <p>${esc(text)}</p>
    ${actionHtml}
  </div>`;
}
function insightCard(c) {
  const sev = c.severity === "alert" ? "alert" : c.severity === "warning" ? "warning" : "info";
  const ic = sev === "alert" ? "alert" : sev === "warning" ? "info" : "sparkles";
  return `<div class="card insight ${sev}">
    <span class="insight-ic">${icon(ic)}</span>
    <div class="insight-main">
      <h3>${esc(c.title)}</h3>
      <p>${esc(c.body)}</p>
      <div class="action">${icon("arrowRight")}<span>${esc(c.suggested_action)}</span></div>
    </div>
  </div>`;
}

async function loadMe() {
  S.me = await api("GET", "/v1/auth/me");
}

async function init() {
  $("logoutBtn").addEventListener("click", logout);
  document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => go(b.dataset.nav)));
  if (S.token) {
    try {
      await loadMe();
      if (!S.me.business) return renderOnboarding();
      return go("home");
    } catch {
      clearSession();
    }
  }
  renderAuth();
}

async function logout() {
  try {
    await api("POST", "/v1/auth/logout");
  } catch {
    /* ignore */
  }
  clearSession();
  renderAuth();
}

function go(name) {
  if (name === "laporan" && S.me.role !== "owner") {
    toast("Laporan hanya untuk pemilik usaha.");
    return;
  }
  S.view = name;
  setActiveNav(name);
  renderView();
}

/* ---------- Auth ---------- */

function renderAuth() {
  showChrome(false);
  const isReg = S.authMode === "register";
  view().className = "view narrow";
  view().innerHTML = `
    <section class="auth-screen">
      <div class="auth-brand">
        <span class="brand-logo" aria-hidden="true">${icon("store")}</span>
        <h1>UMKM OS</h1>
        <p class="auth-tagline">Catat penjualan, lihat laba asli, tahu langkah berikutnya.</p>
      </div>
      <div class="card auth-card">
        <div class="seg" role="tablist" aria-label="Pilih masuk atau daftar">
          <button type="button" role="tab" aria-selected="${!isReg}" class="seg-btn ${!isReg ? "active" : ""}" id="tabLogin">Masuk</button>
          <button type="button" role="tab" aria-selected="${isReg}" class="seg-btn ${isReg ? "active" : ""}" id="tabRegister">Daftar</button>
        </div>
        <form id="authForm" class="stack">
          <label>Nomor HP
            <input id="fPhone" inputmode="tel" autocomplete="tel" placeholder="081234567890" required>
          </label>
          ${isReg ? `<label>Nama
            <input id="fName" autocomplete="name" placeholder="Nama Anda" required>
          </label>` : ""}
          <label>PIN (4–6 angka)
            <input id="fPin" type="password" inputmode="numeric" autocomplete="${isReg ? "new-password" : "current-password"}" maxlength="6" placeholder="••••" required>
          </label>
          <button class="btn primary block lg" type="submit">${isReg ? "Daftar" : "Masuk"}</button>
        </form>
      </div>
      <p class="auth-note">${icon("shield")}<span>Data usaha Anda hanya bisa dilihat oleh akun usaha Anda. PIN disimpan terenkripsi di server.</span></p>
    </section>`;
  on("tabLogin", "click", () => { S.authMode = "login"; renderAuth(); });
  on("tabRegister", "click", () => { S.authMode = "register"; renderAuth(); });
  on("authForm", "submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    try {
      if (btn) { btn.disabled = true; btn.textContent = "Memproses…"; }
      const phone = $("fPhone").value.trim();
      const pin = $("fPin").value.trim();
      if (isReg) {
        await api("POST", "/v1/auth/register", { phone, name: $("fName").value.trim(), pin });
      }
      const res = await api("POST", "/v1/auth/login", { phone, pin });
      setSession(res.token);
      await loadMe();
      if (!S.me.business) renderOnboarding();
      else go("home");
    } catch (err) {
      toast(err.message);
      if (btn) { btn.disabled = false; btn.textContent = isReg ? "Daftar" : "Masuk"; }
    }
  });
}

function renderOnboarding() {
  showChrome(false);
  view().className = "view narrow";
  view().innerHTML = `
    <div class="page-head">
      <h2 class="page-title">Atur usaha Anda</h2>
      <p class="page-sub">Isi data dasar usaha. Bisa diubah lagi nanti di menu Usaha.</p>
    </div>
    <form id="bizForm" class="card stack">
      <label>Nama usaha <input id="bName" placeholder="Contoh: Warung Bu Sari" required></label>
      <label>Bidang usaha
        <select id="bSector"><option value="kuliner">Kuliner (makanan & minuman)</option></select>
      </label>
      <label>Zona waktu
        <select id="bTz">
          <option value="WIB">WIB (Sumatra, Jawa, Kalimantan Barat/Tengah)</option>
          <option value="WITA">WITA (Bali, Sulawesi, Kalimantan Selatan/Timur)</option>
          <option value="WIT">WIT (Maluku, Papua)</option>
        </select>
      </label>
      <label>Jam mulai hari usaha
        <input id="bDayStart" type="number" min="0" max="12" value="0" inputmode="numeric">
      </label>
      <p class="field-hint">${icon("info")} Buka lewat tengah malam? Isi jam mulai hari, misal 4. Penjualan dini hari masuk ke hari sebelumnya.</p>
      <label>Alamat (opsional) <input id="bAddress" placeholder="Alamat usaha"></label>
      <button class="btn primary block lg" type="submit">Mulai pakai UMKM OS</button>
    </form>`;
  on("bizForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/v1/businesses", {
        name: $("bName").value.trim(),
        sector: $("bSector").value,
        timezone: $("bTz").value,
        day_start_hour: numVal("bDayStart"),
        address: $("bAddress").value.trim(),
      });
      await loadMe();
      toast("Usaha siap dipakai.");
      go("home");
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------- Router ---------- */

function renderView() {
  view().className = "view";
  showChrome(true);
  if (S.view === "home") return renderHome();
  if (S.view === "catat") return enterCatat();
  if (S.view === "produk") return enterProduk();
  if (S.view === "laporan") return enterLaporan();
  if (S.view === "usaha") return enterUsaha();
}

/* ---------- Home ---------- */

function homeStat(icName, label, value, sub = "", tone = "") {
  return `<div class="stat">
    <div class="stat-top"><span class="stat-ic ${tone}">${icon(icName)}</span><span class="stat-label">${esc(label)}</span></div>
    <div class="stat-value num">${value}</div>
    ${sub ? `<div class="stat-sub">${esc(sub)}</div>` : ""}
  </div>`;
}

async function renderHome() {
  setActiveNav("home");
  loadingView();
  try {
    const isOwner = S.me.role === "owner";
    const [dash, ins] = await Promise.all([
      api("GET", "/v1/dashboard"),
      isOwner ? api("GET", "/v1/insights").catch(() => ({ cards: [] })) : Promise.resolve({ cards: [] }),
    ]);
    const t = dash.today;
    const y = dash.yesterday || {};
    const cards = (ins.cards || []).slice(0, 3);
    let delta = "";
    if (y.transaction_count > 0 && t.transaction_count > 0) {
      if (y.estimated_profit > 0) {
        const pct = Math.round(((t.estimated_profit - y.estimated_profit) / y.estimated_profit) * 100);
        const up = pct >= 0;
        delta = `<span class="hero-delta">${icon(up ? "trendUp" : "trendDown")} ${up ? "+" : "−"}${Math.abs(pct)}% dari kemarin</span>`;
      } else {
        delta = `<span class="hero-delta">Kemarin ${rp(y.estimated_profit)}</span>`;
      }
    }
    const best = (dash.best_sellers_today || [])[0];
    const bestValue = best ? esc(best.name) : "-";
    const bestSub = best ? `${best.qty_sold} terjual hari ini` : "Belum ada penjualan";
    view().innerHTML = `
      <div class="page-head">
        <h1 class="page-title">Beranda</h1>
        <p class="page-sub">Ringkasan hari ini · ${esc(fmtDate(dash.business_date))}</p>
      </div>
      <div class="card hero">
        <div class="hero-top">
          <span class="hero-label">${icon("trendUp")} Estimasi laba hari ini</span>
          ${delta}
        </div>
        <div class="hero-value">${rp(t.estimated_profit)}</div>
        <div class="hero-split">
          <div class="hero-item"><span class="hero-k">Penjualan</span><span class="hero-v num">${rp(t.sales_total)}</span></div>
          <div class="hero-item"><span class="hero-k">Pengeluaran</span><span class="hero-v num">${rp(t.expenses_total)}</span></div>
          <div class="hero-item"><span class="hero-k">Laba kotor</span><span class="hero-v num">${rp(t.gross_profit)}</span></div>
        </div>
      </div>
      <div class="quick-actions">
        <button class="qa primary" id="qSale" type="button">${icon("plus")}<span>Jual</span></button>
        <button class="qa" id="qExpense" type="button">${icon("wallet")}<span>Pengeluaran</span></button>
        <button class="qa" id="qClose" type="button">${icon("lock")}<span>Tutup Buku</span></button>
      </div>
      <div class="stat-grid">
        ${homeStat("receipt", "Transaksi", t.transaction_count, "hari ini")}
        ${homeStat("wallet", "Kas di laci", dash.drawer.closed_today ? "Sudah tutup" : rp(dash.drawer.expected_cash), dash.drawer.closed_today ? "Hari ini terkunci" : "Perkiraan", "blue")}
        ${homeStat("clock", "Belum dibayar", rp(t.unpaid_total), "Utang pelanggan", "amber")}
        ${homeStat("box", "Terlaris hari ini", best ? esc(best.name) : "-", bestSub)}
      </div>
      <p class="field-hint" style="margin-top:10px">${icon("info")} Estimasi laba = penjualan − HPP barang terjual − pengeluaran tercatat. Biaya bersama lain belum dihitung.</p>
      ${cards.length ? `<div class="sec-head"><h2 class="sec-title">Perlu perhatian</h2></div>${cards.map(insightCard).join("")}` : ""}
      ${(dash.low_stock && dash.low_stock.length) || (dash.expiring_soon && dash.expiring_soon.length) ? `
        <div class="card">
          <div class="card-head"><h3>${icon("alert")} Stok perlu dicek</h3><span class="badge warn">${dash.low_stock.length + (dash.expiring_soon || []).length} item</span></div>
          ${(dash.low_stock || []).map((p) => `
            <div class="list-row">
              <span class="avatar sm amber">${icon("box")}</span>
              <div class="list-main"><div class="list-title">${esc(p.name)}</div><div class="list-sub">Minimum ${p.min_stock} ${esc(p.unit)}</div></div>
              <div class="list-side"><div class="list-title num">${p.qty_on_hand} ${esc(p.unit)}</div><span class="badge warn">Menipis</span></div>
            </div>`).join("")}
          ${(dash.expiring_soon || []).map((l) => `
            <div class="list-row">
              <span class="avatar sm amber">${icon("clock")}</span>
              <div class="list-main"><div class="list-title">${esc(l.name)}</div><div class="list-sub">Kedaluwarsa ${esc(fmtDate(l.expires_at))} (${l.days_left} hari lagi)</div></div>
              <div class="list-side"><div class="list-title num">${l.qty} ${esc(l.unit)}</div><span class="badge warn">Segera habis</span></div>
            </div>`).join("")}
        </div>` : ""}
      <div class="card">
        <div class="card-head"><h3>Transaksi terakhir</h3>${isOwner && dash.recent_transactions.length ? `<button class="link-btn" type="button" id="goLaporan">Lihat laporan</button>` : ""}</div>
        ${dash.recent_transactions.length ? dash.recent_transactions.map((tr) => `
          <div class="list-row">
            <span class="avatar sm ${tr.status === "voided" ? "gray" : tr.is_paid ? "" : "amber"}">${icon(methodIcon(tr.payment_method))}</span>
            <div class="list-main">
              <div class="list-title num">${esc(tr.receipt_no)}</div>
              <div class="list-sub">${esc(METHOD_LABEL[tr.payment_method] || tr.payment_method)} · ${tr.status === "voided" ? '<span class="badge bad">Dibatalkan</span>' : (tr.is_paid ? '<span class="badge ok">Lunas</span>' : '<span class="badge warn">Belum bayar</span>')}</div>
            </div>
            <div class="list-side">
              <div class="list-title num">${rp(tr.total)}</div>
              ${isOwner && tr.status === "completed" ? `<button class="btn small danger" type="button" data-void="${esc(tr.id)}">Batalkan</button>` : ""}
            </div>
          </div>`).join("") : emptyState("receipt", "Belum ada transaksi", "Transaksi yang Anda catat hari ini akan muncul di sini.")}
      </div>`;
    on("qSale", "click", () => { S.catatTab = "jual"; go("catat"); });
    on("qExpense", "click", () => { S.catatTab = "keluar"; go("catat"); });
    on("qClose", "click", () => go("usaha"));
    on("goLaporan", "click", () => go("laporan"));
    each("[data-void]", "click", async (e, el) => {
      const reason = window.prompt("Alasan pembatalan (wajib, contoh: salah input):");
      if (!reason) return;
      try {
        await api("POST", `/v1/sales/${el.dataset.void}/void`, { reason });
        toast("Transaksi dibatalkan. Stok dikembalikan.");
        renderHome();
      } catch (err) {
        toast(err.message);
      }
    });
  } catch (err) {
    errorView(err, renderHome);
  }
}

/* ---------- Catat ---------- */

async function enterCatat(quiet = false) {
  setActiveNav("catat");
  if (!quiet) loadingView();
  try {
    const isOwner = S.me.role === "owner";
    const [prod, ing, cats, inv] = await Promise.all([
      api("GET", "/v1/products?kind=product"),
      api("GET", "/v1/products?kind=ingredient"),
      api("GET", "/v1/categories?kind=expense"),
      api("GET", "/v1/inventory"),
    ]);
    S.products = prod.products;
    S.ingredients = ing.products;
    S.expenseCats = cats.categories;
    S.inventory = inv.inventory;
    if (!isOwner && S.catatTab === "opname") S.catatTab = "jual";
    renderCatat();
  } catch (err) {
    errorView(err, () => enterCatat());
  }
}

function cartTotals() {
  let subtotal = 0;
  for (const line of S.cart) {
    const p = S.products.find((x) => x.id === line.product_id);
    if (p) subtotal += p.price * line.qty;
  }
  return subtotal;
}
function saleMethod() {
  const el = document.querySelector('input[name="fMethod"]:checked');
  return el ? el.value : "cash";
}

function renderCatat() {
  const isOwner = S.me.role === "owner";
  let tabs = [["jual", "Jual", "cart"], ["keluar", "Pengeluaran", "wallet"], ["masuk", "Bahan Masuk", "box"], ["opname", "Opname", "scale"]];
  if (!isOwner) tabs = tabs.filter((t) => t[0] !== "opname");
  let body = "";
  if (S.catatTab === "jual") body = renderJualTab();
  else if (S.catatTab === "keluar") body = renderKeluarTab();
  else if (S.catatTab === "masuk") body = renderMasukTab();
  else body = renderOpnameTab();
  view().innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Catat</h1>
      <p class="page-sub">Penjualan, pengeluaran, bahan masuk, dan hitung stok.</p>
    </div>
    <div class="seg seg-tabs">${tabs.map(([k, label, ic]) => `<button type="button" class="seg-btn ${S.catatTab === k ? "active" : ""}" data-tab="${k}">${icon(ic)}<span>${label}</span></button>`).join("")}</div>
    ${body}`;
  each("[data-tab]", "click", (e, el) => { S.catatTab = el.dataset.tab; renderCatat(); });
  bindCatatHandlers();
}

function renderJualTab() {
  if (S.lastSale) {
    const tr = S.lastSale;
    return `<div class="card receipt-card">
      <div class="success-ring">${icon("check")}</div>
      <h3>Penjualan tersimpan</h3>
      <p class="page-sub">Struk ${esc(tr.receipt_no)}</p>
      <div class="receipt-box">
        <div class="kv"><span class="k">Total belanja</span><span class="v">${rp(tr.total)}</span></div>
        <div class="kv"><span class="k">Dibayar (${esc(METHOD_LABEL[tr.payment_method] || tr.payment_method)})</span><span class="v">${rp(tr.amount_paid)}</span></div>
        <div class="kv total"><span class="k">Kembalian</span><span class="v">${rp(tr.change)}</span></div>
      </div>
      <button class="btn primary block lg" id="newSale" type="button" style="margin-top:12px">${icon("plus")} Transaksi baru</button>
    </div>`;
  }
  const subtotal = cartTotals();
  const itemCount = S.cart.reduce((n, l) => n + l.qty, 0);
  let cartHtml;
  if (S.cart.length) {
    cartHtml = `<div class="card">
      <div class="card-head">
        <h3>Keranjang <span class="count-pill">${itemCount}</span></h3>
        <button class="link-btn" type="button" data-clear="1">Kosongkan</button>
      </div>
      ${S.cart.map((line) => {
        const p = S.products.find((x) => x.id === line.product_id);
        if (!p) return "";
        return `<div class="cart-line">
          <div class="list-main">
            <div class="list-title">${esc(p.name)}</div>
            <div class="list-sub num">${rp(p.price)} × ${line.qty} = <b>${rp(p.price * line.qty)}</b></div>
          </div>
          <div class="stepper">
            <button class="step-btn" type="button" data-dec="${esc(p.id)}" aria-label="Kurangi ${esc(p.name)}">−</button>
            <span class="step-val num">${line.qty}</span>
            <button class="step-btn" type="button" data-inc="${esc(p.id)}" aria-label="Tambah ${esc(p.name)}">+</button>
          </div>
        </div>`;
      }).join("")}
      <div class="divider"></div>
      <div class="stack">
        <label>Diskon (Rp, opsional) <input id="fDiscount" type="number" min="0" inputmode="numeric" value="0"></label>
        <div>
          <div class="label-text" style="margin-bottom:6px">Metode bayar</div>
          <div class="choice-row" role="radiogroup" aria-label="Metode bayar">
            ${[["cash", "Tunai"], ["qris", "QRIS"], ["transfer", "Transfer"], ["other", "Lainnya"], ["unpaid", "Belum bayar"]].map(([v, l]) => `<label class="choice"><input type="radio" name="fMethod" value="${v}" ${v === "cash" ? "checked" : ""}><span>${l}</span></label>`).join("")}
          </div>
        </div>
        <div id="cashBox" class="field-group">
          <span class="label-text">Uang diterima (Rp)</span>
          <div class="input-row">
            <input id="fPaid" type="number" min="0" inputmode="numeric" placeholder="0" aria-label="Uang diterima (Rp)">
            <button class="btn" id="exactBtn" type="button">Uang pas</button>
          </div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="total-row"><span class="total-label">Total</span><span class="total-value num" id="saleTotal">${rp(subtotal)}</span></div>
      <p class="field-hint" style="margin:8px 0 12px">${icon("info")} Belum bayar dicatat sebagai utang pelanggan, bukan uang kas.</p>
      <button class="btn primary block lg" id="saveSale" type="button">${icon("check")} Simpan penjualan</button>
    </div>`;
  } else {
    cartHtml = `<div class="card empty compact">
      <span class="empty-ic">${icon("cart")}</span>
      <h3>Keranjang kosong</h3>
      <p>Ketuk produk di bawah untuk menambah ke keranjang.</p>
    </div>`;
  }
  const productPicker = S.products.length
    ? `<div class="p-grid">${S.products.map((p) => {
        const inCart = S.cart.find((l) => l.product_id === p.id);
        return `<button type="button" class="p-tile" data-add="${esc(p.id)}" aria-label="Tambah ${esc(p.name)} ke keranjang">
          <span class="p-badge ${inCart ? "on" : ""}">${inCart ? inCart.qty : icon("plus")}</span>
          <span class="avatar">${esc(initials(p.name))}</span>
          <span class="p-name">${esc(p.name)}</span>
          <span class="p-price num">${rp(p.price)}</span>
        </button>`;
      }).join("")}</div>`
    : `<div class="card">${emptyState("box", "Belum ada produk", "Tambahkan produk di menu Produk agar bisa dijual.", `<button class="btn primary" type="button" id="toProduk">Buka Produk</button>`)}</div>`;
  return `${cartHtml}
    <div class="sec-head"><h2 class="sec-title">Pilih produk</h2><span class="sec-hint">${S.products.length} menu</span></div>
    ${productPicker}`;
}

function renderKeluarTab() {
  return `<form id="expenseForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar amber">${icon("wallet")}</span>
      <div><h3>Catat pengeluaran</h3><p class="form-sub">Belanja operasional, bahan, gas, listrik, dan lainnya.</p></div>
    </div>
    <label>Jumlah (Rp) <input id="eAmount" class="money-input" type="number" min="1" inputmode="numeric" placeholder="0" required></label>
    <label>Kategori
      <select id="eCat">${S.expenseCats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select>
    </label>
    <label>Dibayar dari
      <select id="eFrom">
        <option value="till">Uang kas / laci</option>
        <option value="other">Sumber lain (tabungan, transfer, pribadi)</option>
      </select>
    </label>
    <label>Catatan (opsional) <input id="eNote" maxlength="200" placeholder="Contoh: beli es batu"></label>
    <button class="btn primary block lg" type="submit">${icon("check")} Simpan pengeluaran</button>
    <p class="field-hint">${icon("info")} Pengeluaran dari kas laci mengurangi uang yang diharapkan saat tutup buku.</p>
  </form>`;
}

function renderMasukTab() {
  if (!S.ingredients.length) {
    return `<div class="card">${emptyState("box", "Belum ada bahan baku", "Tambahkan bahan di menu Produk > Bahan Baku agar bisa dicatat pembeliannya.", `<button class="btn primary" type="button" id="toProdukBahan">Buka Bahan</button>`)}</div>`;
  }
  const sel = S.purchaseFor && S.ingredients.find((i) => i.id === S.purchaseFor) ? S.purchaseFor : S.ingredients[0].id;
  const ing = S.ingredients.find((i) => i.id === sel);
  return `<form id="purchaseForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar blue">${icon("box")}</span>
      <div><h3>Catat bahan masuk</h3><p class="form-sub">Pembelian bahan baru. Stok dan harga modal ikut diperbarui.</p></div>
    </div>
    <label>Bahan
      <select id="pProduct">${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === sel ? "selected" : ""}>${esc(i.name)} (stok ${i.stock} ${esc(i.unit)})</option>`).join("")}</select>
    </label>
    <div class="grid2">
      <label>Jumlah beli <input id="pQty" type="number" min="1" step="0.01" inputmode="decimal" required></label>
      <label>Satuan beli
        <select id="pUnit">${options(UNITS, ing.unit)}</select>
      </label>
    </div>
    <label>Total harga beli (Rp) <input id="pCost" class="money-input" type="number" min="1" inputmode="numeric" placeholder="0" required></label>
    <div class="grid2">
      <label>Tanggal kedaluwarsa (opsional) <input id="pExp" type="date"></label>
      <label>Catatan (opsional) <input id="pNote" maxlength="200" placeholder="Contoh: beli di pasar"></label>
    </div>
    <button class="btn primary block lg" type="submit">${icon("check")} Simpan bahan masuk</button>
    <p class="field-hint">${icon("info")} Harga modal per satuan bahan dihitung otomatis dari total harga dibagi jumlah. HPP resep ikut diperbarui.</p>
  </form>`;
}

function renderOpnameTab() {
  if (!S.inventory.length) {
    return `<div class="card">${emptyState("scale", "Belum ada stok tercatat", "Bahan atau produk yang dilacak stoknya akan muncul di sini.")}</div>`;
  }
  return `<form id="opnameForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar blue">${icon("scale")}</span>
      <div><h3>Stok opname</h3><p class="form-sub">Hitung fisik barang. Selisih tercatat sebagai penyesuaian.</p></div>
    </div>
    <label>Bahan / produk
      <select id="oProduct">${S.inventory.map((i) => `<option value="${esc(i.id)}">${esc(i.name)} (tercatat ${i.qty_on_hand} ${esc(i.unit)})</option>`).join("")}</select>
    </label>
    <label>Jumlah fisik yang dihitung <input id="oQty" class="money-input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" required></label>
    <label>Alasan (opsional) <input id="oReason" maxlength="200" placeholder="Contoh: selisih hitung"></label>
    <button class="btn primary block lg" type="submit">${icon("check")} Simpan penyesuaian</button>
  </form>`;
}

function bindCatatHandlers() {
  on("newSale", "click", () => { S.lastSale = null; renderCatat(); });
  on("toProduk", "click", () => go("produk"));
  on("toProdukBahan", "click", () => { S.produkTab = "bahan"; go("produk"); });
  each("[data-clear]", "click", () => { S.cart = []; renderCatat(); });
  each("[data-add]", "click", (e, el) => {
    const line = S.cart.find((l) => l.product_id === el.dataset.add);
    if (line) line.qty += 1;
    else S.cart.push({ product_id: el.dataset.add, qty: 1 });
    renderCatat();
  });
  each("[data-inc]", "click", (e, el) => {
    const line = S.cart.find((l) => l.product_id === el.dataset.inc);
    if (line) line.qty += 1;
    renderCatat();
  });
  each("[data-dec]", "click", (e, el) => {
    const idx = S.cart.findIndex((l) => l.product_id === el.dataset.dec);
    if (idx >= 0) {
      S.cart[idx].qty -= 1;
      if (S.cart[idx].qty <= 0) S.cart.splice(idx, 1);
    }
    renderCatat();
  });
  const methodInputs = document.querySelectorAll('input[name="fMethod"]');
  if (methodInputs.length) {
    each('input[name="fMethod"]', "change", () => {
      const box = $("cashBox");
      if (box) box.classList.toggle("hidden", saleMethod() !== "cash");
    });
    const box = $("cashBox");
    if (box) box.classList.toggle("hidden", saleMethod() !== "cash");
  }
  on("fDiscount", "input", () => {
    const el = $("saleTotal");
    if (el) el.textContent = rp(Math.max(0, cartTotals() - numVal("fDiscount")));
  });
  on("exactBtn", "click", () => {
    const subtotal = cartTotals();
    const discount = numVal("fDiscount");
    const paid = Math.max(0, subtotal - discount);
    if ($("fPaid")) $("fPaid").value = String(paid);
  });
  on("saveSale", "click", async () => {
    const btn = $("saveSale");
    try {
      btn.disabled = true;
      const discount = numVal("fDiscount");
      const method = saleMethod();
      const body = {
        client_id: uid(),
        items: S.cart.map((l) => ({ product_id: l.product_id, qty: l.qty })),
        discount_total: discount,
        payment_method: method,
      };
      if (method === "cash") body.amount_paid = numVal("fPaid");
      const res = await api("POST", "/v1/sales", body);
      S.lastSale = res.transaction;
      S.cart = [];
      toast("Penjualan tersimpan.");
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
      if (btn) btn.disabled = false;
    }
  });
  on("expenseForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/v1/expenses", {
        amount: numVal("eAmount"),
        category_id: $("eCat").value || null,
        paid_from: $("eFrom").value,
        note: $("eNote").value.trim() || undefined,
      });
      toast("Pengeluaran tersimpan.");
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
    }
  });
  const pProduct = $("pProduct");
  if (pProduct) {
    pProduct.addEventListener("change", () => {
      S.purchaseFor = pProduct.value;
      const ing = S.ingredients.find((i) => i.id === pProduct.value);
      if (ing && $("pUnit")) $("pUnit").value = ing.unit;
    });
  }
  on("purchaseForm", "submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("POST", "/v1/inventory/purchases", {
        product_id: $("pProduct").value,
        qty: numVal("pQty"),
        unit: $("pUnit").value,
        total_cost: numVal("pCost"),
        expires_at: $("pExp").value || undefined,
        note: $("pNote").value.trim() || undefined,
      });
      toast(`Stok bertambah. Harga modal ${rp(res.unit_cost)} per ${res.unit}.`);
      S.purchaseFor = null;
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
    }
  });
  on("opnameForm", "submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("POST", "/v1/inventory/opname", {
        product_id: $("oProduct").value,
        counted_qty: numVal("oQty"),
        reason: $("oReason").value.trim() || undefined,
      });
      toast(res.delta === 0 ? "Jumlah sama dengan catatan." : `Stok disesuaikan (${res.delta > 0 ? "+" : ""}${res.delta}).`);
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------- Produk ---------- */

async function enterProduk() {
  setActiveNav("produk");
  loadingView();
  try {
    const [prod, ing, cats] = await Promise.all([
      api("GET", "/v1/products?kind=product"),
      api("GET", "/v1/products?kind=ingredient"),
      api("GET", "/v1/categories?kind=product"),
    ]);
    S.products = prod.products;
    S.ingredients = ing.products;
    S.categories = cats.categories;
    renderProduk();
  } catch (err) {
    errorView(err, enterProduk);
  }
}

function renderProduk() {
  const isOwner = S.me.role === "owner";
  const seg = `<div class="seg">
    <button type="button" class="seg-btn ${S.produkTab === "produk" ? "active" : ""}" data-ptab="produk">${icon("store")}<span>Produk Jual (${S.products.length})</span></button>
    <button type="button" class="seg-btn ${S.produkTab === "bahan" ? "active" : ""}" data-ptab="bahan">${icon("box")}<span>Bahan Baku (${S.ingredients.length})</span></button>
  </div>`;
  let html = `<div class="page-head">
      <h1 class="page-title">Produk & Bahan</h1>
      <p class="page-sub">Atur menu, harga jual, resep, dan stok bahan.</p>
    </div>${seg}`;
  if (S.produkTab === "produk") {
    if (isOwner && S.formProduct === "new") html += `<div class="card">${renderProductForm(null)}</div>`;
    if (!S.products.length && S.formProduct !== "new") {
      html += `<div class="card">${emptyState("store", "Belum ada produk", "Tambahkan produk jual agar bisa dicatat di menu Catat.", isOwner ? `<button class="btn primary" id="addProduct" type="button">${icon("plus")} Tambah produk</button>` : "")}</div>`;
    } else {
      html += S.products.map((p) => `
        <div class="card">
          <div class="item-head">
            <span class="avatar">${esc(initials(p.name))}</span>
            <div class="item-main">
              <div class="item-title">${esc(p.name)}</div>
              <div class="item-sub">HPP ${rp(p.hpp)} · Margin ${p.margin_percent === null ? "-" : esc(p.margin_percent) + "%"}</div>
            </div>
            <div class="item-side">
              <div class="item-price num">${rp(p.price)}</div>
              <div class="tiny">Harga jual</div>
            </div>
          </div>
          <div class="tag-row">
            ${p.hpp_source === "recipe" ? '<span class="badge ok">HPP resep</span>' : '<span class="badge muted">HPP tetap</span>'}
            ${p.track_stock ? `<span class="badge ${p.low_stock ? "warn" : "muted"}">Stok ${p.stock} ${esc(p.unit)}${p.low_stock ? " · menipis" : ""}</span>` : ""}
          </div>
          ${p.hpp_warning ? `<div class="inline-warn">${icon("alert")}<span>${esc(p.hpp_warning)}</span></div>` : ""}
          ${isOwner ? `<div class="btn-row" style="margin-top:10px">
            <button class="btn small" type="button" data-editp="${esc(p.id)}">${icon("edit")} Edit</button>
            <button class="btn small" type="button" data-recipe="${esc(p.id)}">${icon("receipt")} Resep</button>
            <button class="btn small danger" type="button" data-archive="${esc(p.id)}">${icon("archive")} Arsip</button>
          </div>` : ""}
          ${isOwner && S.formProduct === p.id ? renderProductForm(p) : ""}
          ${isOwner && S.recipeOpen === p.id ? renderRecipeEditor(p) : ""}
        </div>`).join("");
      if (isOwner && S.formProduct !== "new") html += `<button class="btn soft block" id="addProduct" type="button">${icon("plus")} Tambah produk</button>`;
    }
  } else {
    if (isOwner && S.ingredientForm === "new") html += `<div class="card">${renderIngredientForm(null)}</div>`;
    if (!S.ingredients.length && S.ingredientForm !== "new") {
      html += `<div class="card">${emptyState("box", "Belum ada bahan baku", "Tambahkan bahan baku agar HPP resep bisa dihitung.", isOwner ? `<button class="btn primary" id="addIngredient" type="button">${icon("plus")} Tambah bahan</button>` : "")}</div>`;
    } else {
      html += S.ingredients.map((i) => `
        <div class="card">
          <div class="item-head">
            <span class="avatar blue">${esc(initials(i.name))}</span>
            <div class="item-main">
              <div class="item-title">${esc(i.name)}</div>
              <div class="item-sub">Modal ${rp(i.cost_per_unit)} / ${esc(i.unit)} · Minimum ${i.min_stock}</div>
            </div>
            <div class="item-side">
              <span class="badge ${i.low_stock ? "warn" : "ok"}">Stok ${i.stock} ${esc(i.unit)}</span>
              ${i.low_stock ? '<div class="tiny" style="color:var(--amber-600);margin-top:3px">Menipis</div>' : ""}
            </div>
          </div>
          ${isOwner ? `<div class="btn-row" style="margin-top:10px">
            <button class="btn small" type="button" data-editi="${esc(i.id)}">${icon("edit")} Edit</button>
            <button class="btn small" type="button" data-buy="${esc(i.id)}">${icon("plus")} Beli / tambah stok</button>
          </div>` : ""}
          ${isOwner && S.ingredientForm === i.id ? renderIngredientForm(i) : ""}
          ${isOwner && S.purchaseFor === i.id ? renderPurchaseForm(i) : ""}
        </div>`).join("");
      if (isOwner && S.ingredientForm !== "new") html += `<button class="btn soft block" id="addIngredient" type="button">${icon("plus")} Tambah bahan</button>`;
    }
  }
  view().innerHTML = html;
  each("[data-ptab]", "click", (e, el) => { S.produkTab = el.dataset.ptab; S.formProduct = null; S.ingredientForm = null; S.purchaseFor = null; renderProduk(); });
  bindProdukHandlers();
}

function renderProductForm(p) {
  const cats = S.categories.map((c) => `<option value="${esc(c.id)}" ${p && p.category_id === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  return `<form class="inline-form" data-pform="${p ? esc(p.id) : "new"}" ${p ? "" : 'style="margin-top:0;padding-top:0;border-top:0"'}>
    <h3>${p ? "Edit produk" : "Tambah produk"}</h3>
    <label>Nama produk <input class="pf" data-f="name" value="${p ? esc(p.name) : ""}" required maxlength="80"></label>
    <label>Kategori <select class="pf" data-f="category_id"><option value="">Tanpa kategori</option>${cats}</select></label>
    <div class="grid2">
      <label>Harga jual (Rp) <input class="pf" data-f="price" type="number" min="0" inputmode="numeric" value="${p ? p.price : 0}"></label>
      <label>Satuan <select class="pf" data-f="unit">${options(UNITS, p ? p.unit : "porsi")}</select></label>
    </div>
    <div class="grid2">
      <label>HPP tetap (Rp) <input class="pf" data-f="fixed_hpp" type="number" min="0" inputmode="numeric" value="${p ? p.fixed_hpp : 0}"></label>
      <label>Stok minimum <input class="pf" data-f="min_stock" type="number" min="0" step="0.01" value="${p ? p.min_stock : 0}"></label>
    </div>
    <label class="check"><input class="pf" data-f="track_stock" type="checkbox" ${p && p.track_stock ? "checked" : ""}> Lacak stok produk ini</label>
    <p class="field-hint">${icon("info")} HPP tetap dipakai bila produk belum punya resep. Jika resep diisi, HPP dihitung dari bahan.</p>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} Simpan</button>
      <button class="btn" type="button" data-cancel-form="1">Batal</button>
    </div>
  </form>`;
}

function renderRecipeEditor(p) {
  const rf = S.recipeForm || { yield_qty: 1, waste_pct: 0, items: [] };
  const rows = rf.items.map((it, idx) => `
    <div class="rf-row">
      <select class="rf-ing" data-idx="${idx}" aria-label="Bahan">
        ${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === it.ingredient_id ? "selected" : ""}>${esc(i.name)} (${esc(i.unit)})</option>`).join("")}
      </select>
      <input class="rf-qty" data-idx="${idx}" type="number" min="0" step="0.01" value="${it.qty}" aria-label="Jumlah bahan">
      <button class="btn small danger" type="button" data-rfremove="${idx}" aria-label="Hapus bahan">${icon("x")}</button>
    </div>`).join("");
  return `<form class="inline-form" id="recipeForm">
    <h3>Resep: ${esc(p.name)}</h3>
    <p class="field-hint">${icon("info")}<span>HPP per porsi = (total biaya bahan × (1 + waste%)) ÷ hasil produksi. HPP sekarang: <b>${rp(p.hpp)}</b></span></p>
    <div class="grid2">
      <label>Hasil produksi (porsi) <input id="rfYield" type="number" min="0.01" step="0.01" value="${rf.yield_qty}"></label>
      <label>Waste (%) <input id="rfWaste" type="number" min="0" max="100" step="0.1" value="${rf.waste_pct}"></label>
    </div>
    <div class="stack">${rows || '<p class="field-hint">Belum ada bahan. Tekan "Tambah bahan".</p>'}</div>
    <div class="btn-row">
      <button class="btn small" type="button" id="rfAdd">${icon("plus")} Tambah bahan</button>
      <button class="btn small primary" type="submit">${icon("check")} Simpan resep</button>
      <button class="btn small" type="button" id="rfCancel">Tutup</button>
    </div>
  </form>`;
}

function renderIngredientForm(i) {
  return `<form class="inline-form" data-iform="${i ? esc(i.id) : "new"}" ${i ? "" : 'style="margin-top:0;padding-top:0;border-top:0"'}>
    <h3>${i ? "Edit bahan" : "Tambah bahan"}</h3>
    <label>Nama bahan <input class="if" data-f="name" value="${i ? esc(i.name) : ""}" required maxlength="80"></label>
    <div class="grid2">
      <label>Satuan dasar <select class="if" data-f="unit">${options(UNITS, i ? i.unit : "g")}</select></label>
      <label>Harga modal per satuan (Rp) <input class="if" data-f="cost_per_unit" type="number" min="0" inputmode="numeric" value="${i ? i.cost_per_unit : 0}"></label>
    </div>
    <label>Stok minimum <input class="if" data-f="min_stock" type="number" min="0" step="0.01" value="${i ? i.min_stock : 0}"></label>
    <p class="field-hint">${icon("info")} Harga modal per satuan diperbarui otomatis saat Anda mencatat pembelian bahan.</p>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} Simpan</button>
      <button class="btn" type="button" data-cancel-ing="1">Batal</button>
    </div>
  </form>`;
}

function renderPurchaseForm(ing) {
  return `<form class="inline-form" data-buyform="${esc(ing.id)}">
    <h3>Beli ${esc(ing.name)}</h3>
    <div class="grid2">
      <label>Jumlah beli <input class="bf" data-f="qty" type="number" min="0.01" step="0.01" required></label>
      <label>Satuan <select class="bf" data-f="unit">${options(UNITS, ing.unit)}</select></label>
    </div>
    <div class="grid2">
      <label>Total harga (Rp) <input class="bf" data-f="total_cost" type="number" min="1" inputmode="numeric" required></label>
      <label>Kedaluwarsa (opsional) <input class="bf" data-f="expires_at" type="date"></label>
    </div>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} Simpan stok masuk</button>
      <button class="btn" type="button" data-cancel-buy="1">Batal</button>
    </div>
  </form>`;
}

function bindProdukHandlers() {
  on("addProduct", "click", () => { S.formProduct = "new"; S.recipeOpen = null; S.produkTab = "produk"; renderProduk(); });
  on("addIngredient", "click", () => { S.ingredientForm = "new"; S.purchaseFor = null; S.produkTab = "bahan"; renderProduk(); });
  each("[data-editp]", "click", (e, el) => { S.formProduct = el.dataset.editp; S.recipeOpen = null; renderProduk(); });
  each("[data-archive]", "click", async (e, el) => {
    if (!window.confirm("Arsipkan produk ini? Riwayat penjualan tetap tersimpan.")) return;
    try {
      await api("POST", `/v1/products/${el.dataset.archive}/archive`);
      toast("Produk diarsipkan.");
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });
  each("[data-cancel-form]", "click", () => { S.formProduct = null; renderProduk(); });
  each("[data-cancel-ing]", "click", () => { S.ingredientForm = null; renderProduk(); });
  each("[data-cancel-buy]", "click", () => { S.purchaseFor = null; renderProduk(); });

  document.querySelectorAll("[data-pform]").forEach((form) => {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const g = (f) => form.querySelector(`.pf[data-f="${f}"]`);
      const body = {
        name: g("name").value.trim(),
        category_id: g("category_id").value || null,
        price: Number(g("price").value || 0),
        unit: g("unit").value,
        fixed_hpp: Number(g("fixed_hpp").value || 0),
        track_stock: g("track_stock").checked,
        min_stock: Number(g("min_stock").value || 0),
      };
      try {
        const id = form.dataset.pform;
        if (id === "new") await api("POST", "/v1/products", body);
        else await api("PATCH", `/v1/products/${id}`, body);
        toast("Produk tersimpan.");
        S.formProduct = null;
        await enterProduk();
      } catch (err) {
        toast(err.message);
      }
    });
  });

  each("[data-iform]", "submit", async (e, form) => {
    e.preventDefault();
    const g = (f) => form.querySelector(`.if[data-f="${f}"]`);
    const body = { name: g("name").value.trim(), unit: g("unit").value, cost_per_unit: Number(g("cost_per_unit").value || 0), min_stock: Number(g("min_stock").value || 0) };
    try {
      const id = form.dataset.iform;
      if (id === "new") await api("POST", "/v1/ingredients", body);
      else await api("PATCH", `/v1/products/${id}`, body);
      toast("Bahan tersimpan.");
      S.ingredientForm = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });

  each("[data-editi]", "click", (e, el) => { S.ingredientForm = el.dataset.editi; S.purchaseFor = null; renderProduk(); });
  each("[data-buy]", "click", (e, el) => { S.purchaseFor = el.dataset.buy; S.ingredientForm = null; renderProduk(); });
  each("[data-buyform]", "submit", async (e, form) => {
    e.preventDefault();
    const g = (f) => form.querySelector(`.bf[data-f="${f}"]`);
    try {
      const res = await api("POST", "/v1/inventory/purchases", {
        product_id: form.dataset.buyform,
        qty: Number(g("qty").value),
        unit: g("unit").value,
        total_cost: Number(g("total_cost").value),
        expires_at: g("expires_at").value || undefined,
      });
      toast(`Stok bertambah. Harga modal ${rp(res.unit_cost)} per ${res.unit}.`);
      S.purchaseFor = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });

  each("[data-recipe]", "click", async (e, el) => {
    const id = el.dataset.recipe;
    if (S.recipeOpen === id) { S.recipeOpen = null; return renderProduk(); }
    try {
      const res = await api("GET", `/v1/products/${id}`);
      const r = res.product.recipe;
      S.recipeOpen = id;
      S.formProduct = null;
      S.recipeForm = { yield_qty: r ? r.yield_qty : 1, waste_pct: r ? r.waste_pct : 0, items: r ? r.items.map((i) => ({ ingredient_id: i.ingredient_id, qty: i.qty })) : [] };
      if (!S.ingredients.length) toast("Tambahkan bahan baku dulu di tab Bahan Baku.");
      renderProduk();
    } catch (err) {
      toast(err.message);
    }
  });

  const syncRecipeForm = () => {
    if (!S.recipeForm) return;
    S.recipeForm.yield_qty = numVal("rfYield") || S.recipeForm.yield_qty;
    S.recipeForm.waste_pct = numVal("rfWaste");
    document.querySelectorAll(".rf-ing").forEach((sel) => { const i = Number(sel.dataset.idx); if (S.recipeForm.items[i]) S.recipeForm.items[i].ingredient_id = sel.value; });
    document.querySelectorAll(".rf-qty").forEach((inp) => { const i = Number(inp.dataset.idx); if (S.recipeForm.items[i]) S.recipeForm.items[i].qty = Number(inp.value || 0); });
  };
  on("rfAdd", "click", () => {
    syncRecipeForm();
    if (!S.ingredients.length) return toast("Belum ada bahan baku.");
    S.recipeForm.items.push({ ingredient_id: S.ingredients[0].id, qty: 1 });
    renderProduk();
  });
  each("[data-rfremove]", "click", (e, el) => {
    syncRecipeForm();
    S.recipeForm.items.splice(Number(el.dataset.rfremove), 1);
    renderProduk();
  });
  on("rfCancel", "click", () => { S.recipeOpen = null; renderProduk(); });
  on("recipeForm", "submit", async (e) => {
    e.preventDefault();
    syncRecipeForm();
    try {
      const res = await api("PUT", `/v1/products/${S.recipeOpen}/recipe`, {
        yield_qty: S.recipeForm.yield_qty,
        waste_pct: S.recipeForm.waste_pct,
        items: S.recipeForm.items,
      });
      toast(`Resep tersimpan. HPP baru ${rp(res.product.hpp)}.`);
      S.recipeOpen = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------- Laporan ---------- */

async function enterLaporan() {
  setActiveNav("laporan");
  if (S.me.role !== "owner") {
    view().innerHTML = `<div class="card">${emptyState("lock", "Khusus pemilik usaha", "Laporan hanya untuk pemilik usaha.")}</div>`;
    return;
  }
  loadingView();
  try {
    const to = S.me.today;
    const from = addDays(to, -(S.period - 1));
    const [report, ins, ds] = await Promise.all([
      api("GET", `/v1/reports/summary?from=${from}&to=${to}`),
      api("GET", "/v1/insights"),
      api("GET", "/v1/insights/dead-stock"),
    ]);
    S.report = { ...report, from, to };
    S.insights = ins.cards || [];
    S.deadStock = ds;
    renderLaporan();
  } catch (err) {
    errorView(err, enterLaporan);
  }
}

function salesChart(r) {
  const rows = [];
  const byDate = new Map();
  (r.by_day || []).forEach((d) => byDate.set(d.date, d));
  for (let d = r.from; d <= r.to; d = addDays(d, 1)) {
    const rec = byDate.get(d) || {};
    rows.push({ date: d, sales: Number(rec.sales) || 0 });
  }
  const max = Math.max(1, ...rows.map((x) => x.sales));
  const step = S.period === 7 ? 1 : 5;
  return `<div class="card">
    <div class="card-head"><h3>Penjualan harian</h3><span class="sec-hint">${S.period} hari terakhir</span></div>
    <div class="vchart ${S.period > 7 ? "dense" : ""}" role="img" aria-label="Grafik total penjualan harian">
      ${rows.map((x, i) => {
        const pct = x.sales > 0 ? Math.max(5, Math.round((x.sales / max) * 100)) : 2;
        const showLabel = S.period === 7 || i === 0 || i === rows.length - 1 || i % step === 0;
        return `<div class="vcol" title="${esc(fmtDate(x.date))}: ${rp(x.sales)}">
          <div class="vbar-wrap"><span class="vbar ${x.sales > 0 ? "" : "zero"}" style="height:${pct}%"></span></div>
          <span class="vlabel">${showLabel ? Number(x.date.slice(8, 10)) : ""}</span>
        </div>`;
      }).join("")}
    </div>
    <p class="field-hint" style="margin-top:6px">${icon("info")} Tinggi batang = total penjualan (bukan laba). Angka di bawah = tanggal.</p>
  </div>`;
}

function renderLaporan() {
  const r = S.report;
  const s = r.summary;
  const sim = S.simInputs || { price_change_pct: 0, volume_change_pct: 0, ingredient_cost_change_pct: 0, discount_pct: 0 };
  const ds = S.deadStock || { slow_moving_products: [], expiring_lots: [], slow_ingredients: [] };
  const top = r.top_products.slice(0, 5);
  const maxTopProfit = Math.max(1, ...top.map((p) => Math.abs(p.gross_profit)));
  const expCats = r.expenses_by_category || [];
  const maxExp = Math.max(1, ...expCats.map((c) => c.total));
  const expSum = expCats.reduce((n, c) => n + c.total, 0);
  const hasDead = ds.expiring_lots.length || ds.slow_moving_products.length || ds.slow_ingredients.length;

  view().innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Laporan</h1>
      <p class="page-sub">Periode ${esc(fmtDate(r.from))} – ${esc(fmtDate(r.to))}</p>
    </div>
    <div class="seg">
      <button type="button" class="seg-btn ${S.period === 7 ? "active" : ""}" data-period="7">${icon("calendar")}<span>7 hari</span></button>
      <button type="button" class="seg-btn ${S.period === 30 ? "active" : ""}" data-period="30">${icon("calendar")}<span>30 hari</span></button>
    </div>
    <div class="card hero">
      <div class="hero-top"><span class="hero-label">${icon("trendUp")} Estimasi laba periode ini</span></div>
      <div class="hero-value">${rp(s.estimated_profit)}</div>
      <div class="hero-split">
        <div class="hero-item"><span class="hero-k">Penjualan</span><span class="hero-v num">${rp(s.sales_total)}</span></div>
        <div class="hero-item"><span class="hero-k">HPP</span><span class="hero-v num">${rp(s.cogs_total)}</span></div>
        <div class="hero-item"><span class="hero-k">Pengeluaran</span><span class="hero-v num">${rp(s.expenses_total)}</span></div>
      </div>
    </div>
    <div class="stat-grid">
      ${homeStat("coins", "Laba kotor", rp(s.gross_profit))}
      ${homeStat("receipt", "Transaksi", s.transaction_count, "nota selesai")}
      ${homeStat("banknote", "Penjualan tunai", rp(s.cash_sales), "masuk laci", "blue")}
      ${homeStat("clock", "Belum dibayar", rp(s.unpaid_total), "utang pelanggan", "amber")}
    </div>
    <p class="field-hint" style="margin-top:10px">${icon("info")} ${esc(s.profit_note)}</p>

    ${salesChart(r)}

    <div class="card">
      <div class="card-head"><h3>Produk paling menguntungkan</h3><span class="sec-hint">Laba kotor</span></div>
      ${top.length ? top.map((p, i) => `
        <div class="hbar-row">
          <div class="hbar-top">
            <span class="hbar-name">${i + 1}. ${esc(p.name)}</span>
            <span class="hbar-val num">${rp(p.gross_profit)}</span>
          </div>
          <div class="hbar-track"><span class="hbar-fill" style="width:${Math.max(4, Math.round((Math.abs(p.gross_profit) / maxTopProfit) * 100))}%"></span></div>
          <div class="tiny muted num">${p.qty_sold} terjual · omzet ${rp(p.revenue)}</div>
        </div>`).join("") : emptyState("chart", "Belum ada penjualan", "Penjualan di periode ini akan muncul di sini.")}
    </div>

    <div class="card">
      <div class="card-head"><h3>Pengeluaran per kategori</h3>${expCats.length ? `<span class="sec-hint num">${rp(expSum)}</span>` : ""}</div>
      ${expCats.length ? expCats.map((c) => {
        const share = expSum > 0 ? Math.round((c.total / expSum) * 100) : 0;
        return `<div class="hbar-row">
          <div class="hbar-top">
            <span class="hbar-name">${esc(c.category)}</span>
            <span class="hbar-val num">${rp(c.total)}</span>
          </div>
          <div class="hbar-track"><span class="hbar-fill amber" style="width:${Math.max(4, Math.round((c.total / maxExp) * 100))}%"></span></div>
          <div class="tiny muted num">${share}% dari pengeluaran</div>
        </div>`;
      }).join("") : emptyState("wallet", "Belum ada pengeluaran", "Pengeluaran yang dicatat di periode ini akan tampil di sini.")}
    </div>

    <div class="card">
      <div class="card-head"><h3>Ekspor CSV</h3><span class="sec-hint">Untuk Excel</span></div>
      <div class="btn-row">
        <button class="btn small soft" type="button" data-csv="sales">${icon("download")} Penjualan</button>
        <button class="btn small soft" type="button" data-csv="expenses">${icon("download")} Pengeluaran</button>
        <button class="btn small soft" type="button" data-csv="products">${icon("download")} Produk</button>
      </div>
    </div>

    <div class="sec-head"><h2 class="sec-title">Perhatian & saran</h2></div>
    ${S.insights.slice(0, 4).map(insightCard).join("") || `<div class="card">${emptyState("sparkles", "Belum ada saran", "Saran akan muncul setelah ada cukup data penjualan dan pengeluaran.")}</div>`}

    <div class="card">
      <div class="card-head"><h3>Stok mati & mendekati kedaluwarsa</h3>${hasDead ? "" : ""}</div>
      ${hasDead ? `
        ${ds.expiring_lots.map((l) => `<div class="list-row">
          <span class="avatar sm amber">${icon("clock")}</span>
          <div class="list-main">
            <div class="list-title">${esc(l.name)} — ${l.qty} ${esc(l.unit)}</div>
            <div class="list-sub">Kedaluwarsa ${esc(fmtDate(l.expires_at))} (${l.days_left} hari lagi) · nilai berisiko ${rp(l.value_at_risk)}</div>
            <div class="list-sub">${esc(l.suggestion)}</div>
          </div>
        </div>`).join("")}
        ${ds.slow_moving_products.slice(0, 5).map((p) => `<div class="list-row">
          <span class="avatar sm gray">${icon("box")}</span>
          <div class="list-main">
            <div class="list-title">${esc(p.name)}</div>
            <div class="list-sub">Tidak terjual 14 hari terakhir · ${esc(p.suggestion)}</div>
          </div>
        </div>`).join("")}
        ${ds.slow_ingredients.slice(0, 5).map((p) => `<div class="list-row">
          <span class="avatar sm gray">${icon("box")}</span>
          <div class="list-main">
            <div class="list-title">${esc(p.name)} — sisa ${p.stock} ${esc(p.unit)}</div>
            <div class="list-sub">Tidak terpakai 14 hari terakhir · nilai ${rp(p.value_at_risk)}</div>
            <div class="list-sub">${esc(p.suggestion)}</div>
          </div>
        </div>`).join("")}
      ` : emptyState("checkCircle", "Stok aman", "Tidak ada stok mati atau mendekati kedaluwarsa.")}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("chat")} Tanya usaha (Copilot)</h3><span class="badge muted">Aturan otomatis</span></div>
      <p class="field-hint">${icon("info")} Jawaban dihitung langsung dari data usaha Anda dengan aturan. AI bahasa belum terhubung.</p>
      <div class="chip-row">
        <button class="chip-btn" type="button" data-q="Berapa keuntungan saya hari ini?">Laba hari ini</button>
        <button class="chip-btn" type="button" data-q="Produk mana yang paling menguntungkan?">Produk terbaik</button>
        <button class="chip-btn" type="button" data-q="Bahan baku apa yang stoknya menipis?">Stok bahan</button>
      </div>
      <form id="copilotForm" class="inline-row">
        <input id="fQuestion" maxlength="300" placeholder="Contoh: Berapa keuntungan saya hari ini?" required aria-label="Pertanyaan">
        <button class="btn primary" type="submit">Tanya</button>
      </form>
      ${S.copilotAnswer ? `<pre class="answer-box">${esc(S.copilotAnswer.answer)}</pre><p class="field-hint" style="margin-top:8px">${icon("info")} ${esc(S.copilotAnswer.note)}</p>` : ""}
    </div>

    <div class="card">
      <div class="card-head"><h3>${icon("flask")} Simulasi usaha</h3><span class="sec-hint">${S.period} hari</span></div>
      <p class="field-hint">${icon("info")} Uji perubahan harga, diskon, jumlah terjual, atau harga bahan. Dasar: penjualan ${esc(fmtDate(r.from))} – ${esc(fmtDate(r.to))} dan pengeluaran tercatat dianggap biaya tetap.</p>
      <form id="simForm" class="inline-form" style="margin-top:10px">
        <div class="grid2">
          <label>Ubah harga jual (%) <input id="sPrice" type="number" step="0.1" inputmode="decimal" value="${sim.price_change_pct}"></label>
          <label>Ubah jumlah terjual (%) <input id="sVol" type="number" step="0.1" inputmode="decimal" value="${sim.volume_change_pct}"></label>
        </div>
        <div class="grid2">
          <label>Ubah harga bahan (%) <input id="sCost" type="number" step="0.1" inputmode="decimal" value="${sim.ingredient_cost_change_pct}"></label>
          <label>Diskon (%) <input id="sDisc" type="number" step="0.1" min="0" max="90" inputmode="decimal" value="${sim.discount_pct}"></label>
        </div>
        <button class="btn soft" type="submit">${icon("flask")} Hitung simulasi</button>
      </form>
      ${S.simResult ? (() => {
        const base = S.simResult.base;
        const sc = S.simResult.scenario;
        const diff = sc.estimated_profit - base.estimated_profit;
        return `<div class="receipt-box">
          <div class="kv"><span class="k">Omzet sekarang</span><span class="v">${rp(base.revenue)}</span></div>
          <div class="kv"><span class="k">Omzet simulasi</span><span class="v">${rp(sc.revenue)}</span></div>
          <div class="kv"><span class="k">Estimasi laba sekarang</span><span class="v">${rp(base.estimated_profit)}</span></div>
          <div class="kv"><span class="k">Estimasi laba simulasi</span><span class="v">${rp(sc.estimated_profit)}</span></div>
          <div class="kv total"><span class="k">Perubahan laba</span><span class="v ${diff >= 0 ? "amount-pos" : "amount-neg"}">${diff >= 0 ? "+" : "−"}${rp(Math.abs(diff))}</span></div>
          <div class="kv" style="margin-top:6px"><span class="k">Titik impas</span><span class="v">${S.simResult.break_even.units_per_day === null ? "-" : `${S.simResult.break_even.units_per_day} unit/hari`}</span></div>
          <p class="field-hint" style="margin-top:6px">${icon("info")} ${esc(S.simResult.break_even.note)} ${esc(S.simResult.assumptions.note)}</p>
        </div>`;
      })() : ""}
    </div>`;

  each("[data-period]", "click", (e, el) => { S.period = Number(el.dataset.period); enterLaporan(); });
  each("[data-csv]", "click", (e, el) => downloadCsv(el.dataset.csv));
  each("[data-q]", "click", (e, el) => { $("fQuestion").value = el.dataset.q; $("copilotForm").requestSubmit(); });
  on("copilotForm", "submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    if (btn) { btn.disabled = true; btn.textContent = "Menghitung…"; }
    try {
      S.copilotAnswer = await api("POST", "/v1/copilot", { question: $("fQuestion").value.trim() });
      renderLaporan();
    } catch (err) {
      toast(err.message);
      if (btn) { btn.disabled = false; btn.textContent = "Tanya"; }
    }
  });
  on("simForm", "submit", async (e) => {
    e.preventDefault();
    S.simInputs = { price_change_pct: numVal("sPrice"), volume_change_pct: numVal("sVol"), ingredient_cost_change_pct: numVal("sCost"), discount_pct: numVal("sDisc") };
    try {
      S.simResult = await api("POST", "/v1/simulator", { ...S.simInputs, period_days: S.period });
      renderLaporan();
    } catch (err) {
      toast(err.message);
    }
  });
}

async function downloadCsv(type) {
  try {
    const { from, to } = S.report;
    const res = await fetch(`/v1/reports/export.csv?type=${type}&from=${from}&to=${to}`, { headers: { Authorization: `Bearer ${S.token}` } });
    if (!res.ok) throw new Error("Ekspor gagal.");
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `umkm-os-${type}-${from}-${to}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  } catch (err) {
    toast(err.message);
  }
}

/* ---------- Usaha ---------- */

async function enterUsaha() {
  setActiveNav("usaha");
  loadingView();
  try {
    const isOwner = S.me.role === "owner";
    const [prev, closings, members] = await Promise.all([
      api("GET", `/v1/closings/preview?date=${S.me.today}`),
      api("GET", "/v1/closings?limit=14"),
      isOwner ? api("GET", "/v1/business/members") : Promise.resolve({ members: [] }),
    ]);
    S.closingPreview = prev;
    S.closings = closings.closings;
    S.members = members.members;
    renderUsaha();
  } catch (err) {
    errorView(err, enterUsaha);
  }
}

function renderUsaha() {
  const isOwner = S.me.role === "owner";
  const b = S.me.business;
  const tzKey = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" }[b.timezone] || "WIB";
  const p = S.closingPreview;
  view().innerHTML = `
    <div class="page-head">
      <h1 class="page-title">Usaha</h1>
      <p class="page-sub">Tutup buku, pengaturan, dan akses staf.</p>
    </div>
    <div class="card">
      <div class="card-head">
        <h3>${icon("lock")} Tutup buku</h3>
        <span class="badge ${p.already_closed ? "ok" : "muted"}">${p.already_closed ? "Sudah ditutup" : esc(fmtDate(p.business_date))}</span>
      </div>
      ${p.already_closed ? `
        <div class="statement">
          <div class="kv"><span class="k">Perkiraan kas</span><span class="v">${rp(p.closing.expected_cash)}</span></div>
          <div class="kv"><span class="k">Uang di laci</span><span class="v">${rp(p.closing.counted_cash)}</span></div>
          <div class="kv total"><span class="k">Selisih</span><span class="v ${p.closing.difference === 0 ? "amount-pos" : ""}">${rp(p.closing.difference)}</span></div>
        </div>
        <p class="field-hint">${icon("checkCircle")} Catatan: ${esc(p.closing.note || "-")}. Hari ini sudah ditutup. Data hari ini terkunci.</p>
      ` : `
        <div class="statement">
          <div class="kv"><span class="k">Kas awal</span><span class="v">${rp(p.opening_cash)}</span></div>
          <div class="kv"><span class="k">Penjualan tunai</span><span class="v amount-pos">+ ${rp(p.cash_sales)}</span></div>
          <div class="kv"><span class="k">Pengeluaran dari kas</span><span class="v amount-neg">− ${rp(p.cash_expenses)}</span></div>
          <div class="kv total"><span class="k">Kas yang diharapkan</span><span class="v">${rp(p.expected_cash)}</span></div>
        </div>
        <p class="field-hint" style="margin-bottom:12px">${icon("info")} Tagihan belum dibayar dan pembayaran QRIS/transfer tidak masuk hitungan kas laci.</p>
        <form id="closingForm" class="stack">
          <label>Uang di laci (dihitung) <input id="cCounted" class="money-input" type="number" min="0" inputmode="numeric" placeholder="0" required></label>
          <label>Catatan selisih (wajib bila uang tidak sama dengan perkiraan) <input id="cNote" maxlength="300" placeholder="Contoh: kembalian salah hitung"></label>
          <button class="btn primary block lg" type="submit">${icon("check")} Tutup buku</button>
        </form>
      `}
    </div>
    <div class="card">
      <div class="card-head"><h3>Riwayat tutup buku</h3><span class="sec-hint">${S.closings.length} catatan</span></div>
      ${S.closings.length ? S.closings.map((c) => `
        <div class="list-row">
          <span class="avatar sm ${c.difference === 0 ? "" : "amber"}">${icon("calendar")}</span>
          <div class="list-main">
            <div class="list-title">${esc(fmtDate(c.business_date))}</div>
            <div class="list-sub num">Perkiraan ${rp(c.expected_cash)} · selisih <span class="badge ${c.difference === 0 ? "ok" : "warn"}">${rp(c.difference)}</span>${c.note ? ` · ${esc(c.note)}` : ""}</div>
          </div>
          <div class="list-side"><div class="list-title num">${rp(c.counted_cash)}</div><div class="tiny">Di laci</div></div>
        </div>`).join("") : emptyState("calendar", "Belum ada tutup buku", "Tutup buku hari ini untuk mulai mencatat riwayat kas.")}
    </div>
    ${isOwner ? `
    <div class="card">
      <div class="card-head"><h3>${icon("gear")} Pengaturan usaha</h3></div>
      <form id="bizEditForm" class="stack">
        <label>Nama usaha <input id="sName" value="${esc(b.name)}" required></label>
        <div class="grid2">
          <label>Zona waktu
            <select id="sTz">${["WIB", "WITA", "WIT"].map((z) => `<option value="${z}" ${z === tzKey ? "selected" : ""}>${z}</option>`).join("")}</select>
          </label>
          <label>Jam mulai hari <input id="sDayStart" type="number" min="0" max="12" value="${b.day_start_hour}"></label>
        </div>
        <div class="grid2">
          <label>Toleransi selisih kas (Rp) <input id="sTol" type="number" min="0" inputmode="numeric" value="${b.cash_tolerance}"></label>
          <label>Nomor usaha <input id="sPhone" inputmode="tel" value="${esc(b.phone || "")}"></label>
        </div>
        <label>Alamat <input id="sAddress" value="${esc(b.address || "")}"></label>
        <button class="btn primary block" type="submit">${icon("check")} Simpan pengaturan</button>
      </form>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("users")} Staf / kasir</h3><span class="sec-hint">${S.members.length} orang</span></div>
      ${S.members.map((m) => `
        <div class="list-row">
          <span class="avatar sm ${m.role === "owner" ? "" : "gray"}">${esc(initials(m.name))}</span>
          <div class="list-main">
            <div class="list-title">${esc(m.name)}</div>
            <div class="list-sub num">${esc(m.phone)}</div>
          </div>
          <span class="badge ${m.role === "owner" ? "ok" : "muted"}">${esc(ROLE_LABEL[m.role] || m.role)}</span>
        </div>`).join("")}
      <p class="field-hint" style="margin-top:10px">${icon("info")} Kasir bisa mencatat penjualan, pengeluaran, dan tutup buku. Kasir tidak bisa melihat laporan laba atau mengubah produk.</p>
      <details class="disclosure">
        <summary>Tambah kasir baru</summary>
        <form id="memberForm" class="stack">
          <div class="grid2">
            <label>Nama kasir <input id="mName" required maxlength="80"></label>
            <label>Nomor HP <input id="mPhone" inputmode="tel" placeholder="0812..." required></label>
          </div>
          <label>PIN kasir (4–6 angka) <input id="mPin" type="password" inputmode="numeric" maxlength="6" required></label>
          <button class="btn soft" type="submit">${icon("plus")} Tambah kasir</button>
        </form>
      </details>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("shield")} Keamanan akun</h3></div>
      <details class="disclosure" style="border-top:0;margin-top:0;padding-top:0">
        <summary>Ganti PIN</summary>
        <form id="pinForm" class="stack">
          <div class="grid2">
            <label>PIN lama <input id="oldPin" type="password" inputmode="numeric" maxlength="6" required></label>
            <label>PIN baru <input id="newPin" type="password" inputmode="numeric" maxlength="6" required></label>
          </div>
          <button class="btn soft" type="submit">${icon("lock")} Ganti PIN</button>
        </form>
      </details>
    </div>` : ""}
    <button class="btn danger block" id="logoutBtn2" type="button">${icon("logout")} Keluar dari akun</button>`;

  on("closingForm", "submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("POST", "/v1/closings", { business_date: p.business_date, counted_cash: numVal("cCounted"), note: $("cNote").value.trim() || undefined });
      const diff = res.closing.difference;
      toast(diff === 0 ? "Tutup buku selesai. Kas cocok." : `Tutup buku selesai. Selisih ${rp(diff)}${res.closing.within_tolerance ? "" : " (di atas toleransi)"}.`);
      await enterUsaha();
    } catch (err) {
      toast(err.message);
    }
  });
  on("bizEditForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("PATCH", "/v1/business", {
        name: $("sName").value.trim(),
        timezone: $("sTz").value,
        day_start_hour: numVal("sDayStart"),
        cash_tolerance: numVal("sTol"),
        phone: $("sPhone").value.trim(),
        address: $("sAddress").value.trim(),
      });
      await loadMe();
      showChrome(true);
      toast("Pengaturan tersimpan.");
      await enterUsaha();
    } catch (err) {
      toast(err.message);
    }
  });
  on("memberForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/v1/business/members", { name: $("mName").value.trim(), phone: $("mPhone").value.trim(), pin: $("mPin").value, role: "cashier" });
      toast("Kasir ditambahkan.");
      await enterUsaha();
    } catch (err) {
      toast(err.message);
    }
  });
  on("pinForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/v1/auth/change-pin", { old_pin: $("oldPin").value, new_pin: $("newPin").value });
      toast("PIN diganti. Silakan masuk lagi.");
      clearSession();
      renderAuth();
    } catch (err) {
      toast(err.message);
    }
  });
  on("logoutBtn2", "click", logout);
}

init();
