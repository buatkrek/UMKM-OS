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

function esc(v) {
  return String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
function rp(n) {
  return "Rp " + Math.round(Number(n) || 0).toLocaleString("id-ID");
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
  t.textContent = msg;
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
    $("bizMeta").textContent = `${ROLE_LABEL[S.me.role] || ""} · ${S.me.today}`;
  }
}
function setActiveNav(name) {
  document.querySelectorAll(".nav-btn").forEach((b) => b.classList.toggle("active", b.dataset.nav === name));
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
    <section class="auth">
      <h1 class="brand">UMKM OS</h1>
      <p class="muted">Catat penjualan, lihat laba asli, tahu langkah berikutnya.</p>
      <div class="seg">
        <button type="button" class="seg-btn ${!isReg ? "active" : ""}" id="tabLogin">Masuk</button>
        <button type="button" class="seg-btn ${isReg ? "active" : ""}" id="tabRegister">Daftar</button>
      </div>
      <form id="authForm" class="stack">
        <label>Nomor HP
          <input id="fPhone" inputmode="tel" autocomplete="tel" placeholder="081234567890" required>
        </label>
        ${isReg ? `<label>Nama
          <input id="fName" autocomplete="name" placeholder="Nama Anda" required>
        </label>` : ""}
        <label>PIN (4-6 angka)
          <input id="fPin" type="password" inputmode="numeric" autocomplete="${isReg ? "new-password" : "current-password"}" maxlength="6" placeholder="••••" required>
        </label>
        <button class="btn primary block" type="submit">${isReg ? "Daftar" : "Masuk"}</button>
      </form>
      <p class="small muted" style="margin-top:12px">Data usaha Anda hanya bisa dilihat oleh akun usaha Anda. PIN disimpan terenkripsi di server.</p>
    </section>`;
  on("tabLogin", "click", () => { S.authMode = "login"; renderAuth(); });
  on("tabRegister", "click", () => { S.authMode = "register"; renderAuth(); });
  on("authForm", "submit", async (e) => {
    e.preventDefault();
    try {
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
    }
  });
}

function renderOnboarding() {
  showChrome(false);
  view().className = "view narrow";
  view().innerHTML = `
    <h2>Atur usaha Anda</h2>
    <p class="muted small">Isi data dasar usaha. Bisa diubah lagi nanti di menu Usaha.</p>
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
      <p class="small muted">Buka lewat tengah malam? Isi jam mulai hari, misal 4. Penjualan dini hari masuk ke hari sebelumnya.</p>
      <label>Alamat (opsional) <input id="bAddress" placeholder="Alamat usaha"></label>
      <button class="btn primary block" type="submit">Mulai pakai UMKM OS</button>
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

async function renderHome() {
  setActiveNav("home");
  try {
    const isOwner = S.me.role === "owner";
    const [dash, ins] = await Promise.all([
      api("GET", "/v1/dashboard"),
      isOwner ? api("GET", "/v1/insights").catch(() => ({ cards: [] })) : Promise.resolve({ cards: [] }),
    ]);
    const t = dash.today;
    const cards = (ins.cards || []).slice(0, 3);
    view().innerHTML = `
      <div class="card hero">
        <div class="label">Estimasi laba hari ini</div>
        <div class="big">${rp(t.estimated_profit)}</div>
        <div class="split">
          <span>Penjualan <b>${rp(t.sales_total)}</b></span>
          <span>Pengeluaran <b>${rp(t.expenses_total)}</b></span>
        </div>
      </div>
      <div class="grid2">
        <div class="stat"><div class="label">Transaksi</div><div class="value">${t.transaction_count}</div></div>
        <div class="stat"><div class="label">Kas di laci (perkiraan)</div><div class="value">${dash.drawer.closed_today ? "Sudah tutup" : rp(dash.drawer.expected_cash)}</div></div>
        <div class="stat"><div class="label">Belum dibayar</div><div class="value">${rp(t.unpaid_total)}</div></div>
        <div class="stat"><div class="label">Laba kotor</div><div class="value">${rp(t.gross_profit)}</div></div>
      </div>
      <div class="btn-row" style="margin:12px 0">
        <button class="btn primary" id="qSale" type="button">Jual</button>
        <button class="btn" id="qExpense" type="button">Pengeluaran</button>
        <button class="btn" id="qClose" type="button">Tutup Buku</button>
      </div>
      <p class="small muted">Estimasi laba = penjualan - HPP barang terjual - pengeluaran tercatat. Biaya bersama lain belum dihitung.</p>
      ${cards.map((c) => `
        <div class="card insight ${esc(c.severity)}">
          <h3>${esc(c.title)}</h3>
          <p class="small">${esc(c.body)}</p>
          <div class="action">${esc(c.suggested_action)}</div>
        </div>`).join("")}
      ${dash.low_stock.length ? `
        <div class="card">
          <h3>Stok menipis</h3>
          ${dash.low_stock.map((p) => `<div class="kv"><span class="k">${esc(p.name)}</span><span class="v">${p.qty_on_hand} ${esc(p.unit)} <span class="badge warn">min ${p.min_stock}</span></span></div>`).join("")}
        </div>` : ""}
      <div class="card">
        <h3>Transaksi terakhir</h3>
        ${dash.recent_transactions.length ? dash.recent_transactions.map((tr) => `
          <div class="list-item row">
            <div>
              <div class="title">${esc(tr.receipt_no)}</div>
              <div class="sub">${esc(METHOD_LABEL[tr.payment_method] || tr.payment_method)} · ${tr.status === "voided" ? '<span class="badge bad">Dibatalkan</span>' : (tr.is_paid ? '<span class="badge ok">Lunas</span>' : '<span class="badge warn">Belum bayar</span>')}</div>
            </div>
            <div style="text-align:right">
              <div class="num"><b>${rp(tr.total)}</b></div>
              ${isOwner && tr.status === "completed" ? `<button class="btn small danger" type="button" data-void="${esc(tr.id)}">Batalkan</button>` : ""}
            </div>
          </div>`).join("") : '<p class="small muted">Belum ada transaksi.</p>'}
      </div>`;
    on("qSale", "click", () => { S.catatTab = "jual"; go("catat"); });
    on("qExpense", "click", () => { S.catatTab = "keluar"; go("catat"); });
    on("qClose", "click", () => go("usaha"));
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
    view().innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`;
  }
}

/* ---------- Catat ---------- */

async function enterCatat() {
  setActiveNav("catat");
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
    view().innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`;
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

function renderCatat() {
  const isOwner = S.me.role === "owner";
  const tabs = [["jual", "Jual"], ["keluar", "Pengeluaran"], ["masuk", "Bahan Masuk"]];
  if (isOwner) tabs.push(["opname", "Opname"]);
  let body = "";
  if (S.catatTab === "jual") body = renderJualTab();
  else if (S.catatTab === "keluar") body = renderKeluarTab();
  else if (S.catatTab === "masuk") body = renderMasukTab();
  else body = renderOpnameTab();
  view().innerHTML = `
    <div class="seg">${tabs.map(([k, label]) => `<button type="button" class="seg-btn ${S.catatTab === k ? "active" : ""}" data-tab="${k}">${label}</button>`).join("")}</div>
    ${body}`;
  each("[data-tab]", "click", (e, el) => { S.catatTab = el.dataset.tab; renderCatat(); });
  bindCatatHandlers();
}

function renderJualTab() {
  if (S.lastSale) {
    const tr = S.lastSale;
    return `<div class="card">
      <h3>Penjualan tersimpan</h3>
      <div class="kv"><span class="k">Nomor struk</span><span class="v">${esc(tr.receipt_no)}</span></div>
      <div class="kv"><span class="k">Total</span><span class="v">${rp(tr.total)}</span></div>
      <div class="kv"><span class="k">Dibayar (${esc(METHOD_LABEL[tr.payment_method])})</span><span class="v">${rp(tr.amount_paid)}</span></div>
      <div class="kv"><span class="k">Kembalian</span><span class="v">${rp(tr.change)}</span></div>
      <button class="btn primary block" id="newSale" type="button" style="margin-top:8px">Transaksi baru</button>
    </div>`;
  }
  const subtotal = cartTotals();
  const cartHtml = S.cart.length ? `
    <div class="card">
      <h3>Keranjang</h3>
      ${S.cart.map((line) => {
        const p = S.products.find((x) => x.id === line.product_id);
        if (!p) return "";
        return `<div class="cart-line">
          <div><div class="title">${esc(p.name)}</div><div class="sub">${rp(p.price)} × ${line.qty} = <b>${rp(p.price * line.qty)}</b></div></div>
          <div class="row" style="gap:6px">
            <button class="qty-btn" type="button" data-dec="${esc(p.id)}" aria-label="Kurangi">−</button>
            <span class="num" style="min-width:20px;text-align:center">${line.qty}</span>
            <button class="qty-btn" type="button" data-inc="${esc(p.id)}" aria-label="Tambah">+</button>
          </div>
        </div>`;
      }).join("")}
      <div class="spacer"></div>
      <label>Diskon (Rp, opsional) <input id="fDiscount" type="number" min="0" inputmode="numeric" value="0"></label>
      <div class="spacer"></div>
      <label>Metode bayar
        <select id="fMethod">
          <option value="cash">Tunai</option>
          <option value="qris">QRIS</option>
          <option value="transfer">Transfer</option>
          <option value="other">Lainnya</option>
          <option value="unpaid">Belum bayar (utang)</option>
        </select>
      </label>
      <div id="cashBox">
        <div class="spacer"></div>
        <label>Uang diterima (Rp)
          <input id="fPaid" type="number" min="0" inputmode="numeric" placeholder="0">
        </label>
        <button class="btn small" id="exactBtn" type="button" style="margin-top:6px">Uang pas</button>
      </div>
      <div class="spacer"></div>
      <div class="kv"><span class="k">Subtotal</span><span class="v">${rp(subtotal)}</span></div>
      <button class="btn primary block" id="saveSale" type="button">Simpan penjualan</button>
    </div>` : `<div class="card"><p class="small muted">Ketuk produk untuk menambah ke keranjang.</p></div>`;
  return `${cartHtml}
    <h3>Pilih produk</h3>
    ${S.products.length ? `<div class="grid-products">${S.products.map((p) => `
      <button type="button" class="product-tile" data-add="${esc(p.id)}">
        <span class="pname">${esc(p.name)}</span>
        <span class="pprice">${rp(p.price)}</span>
      </button>`).join("")}</div>` : `<div class="card"><p class="small muted">Belum ada produk. Tambahkan di menu Produk.</p><button class="btn" type="button" id="toProduk">Buka Produk</button></div>`}`;
}

function renderKeluarTab() {
  return `<form id="expenseForm" class="card stack">
    <h3>Catat pengeluaran</h3>
    <label>Jumlah (Rp) <input id="eAmount" type="number" min="1" inputmode="numeric" required></label>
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
    <button class="btn primary block" type="submit">Simpan pengeluaran</button>
    <p class="small muted">Pengeluaran dari kas laci mengurangi uang yang diharapkan saat tutup buku.</p>
  </form>`;
}

function renderMasukTab() {
  if (!S.ingredients.length) {
    return `<div class="card"><p class="small muted">Belum ada bahan baku. Tambahkan bahan di menu Produk &gt; Bahan.</p><button class="btn" type="button" id="toProdukBahan">Buka Bahan</button></div>`;
  }
  const sel = S.purchaseFor && S.ingredients.find((i) => i.id === S.purchaseFor) ? S.purchaseFor : S.ingredients[0].id;
  const ing = S.ingredients.find((i) => i.id === sel);
  return `<form id="purchaseForm" class="card stack">
    <h3>Catat bahan masuk (pembelian)</h3>
    <label>Bahan
      <select id="pProduct">${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === sel ? "selected" : ""}>${esc(i.name)} (stok ${i.stock} ${esc(i.unit)})</option>`).join("")}</select>
    </label>
    <label>Jumlah beli <input id="pQty" type="number" min="1" step="0.01" inputmode="decimal" required></label>
    <label>Satuan beli
      <select id="pUnit">${options(UNITS, ing.unit)}</select>
    </label>
    <label>Total harga beli (Rp) <input id="pCost" type="number" min="1" inputmode="numeric" required></label>
    <label>Tanggal kedaluwarsa (opsional) <input id="pExp" type="date"></label>
    <label>Catatan (opsional) <input id="pNote" maxlength="200" placeholder="Contoh: beli di pasar"></label>
    <button class="btn primary block" type="submit">Simpan bahan masuk</button>
    <p class="small muted">Harga modal per satuan bahan dihitung otomatis dari total harga dibagi jumlah. HPP resep ikut diperbarui.</p>
  </form>`;
}

function renderOpnameTab() {
  if (!S.inventory.length) {
    return `<div class="card"><p class="small muted">Belum ada bahan atau produk yang dilacak stoknya.</p></div>`;
  }
  return `<form id="opnameForm" class="card stack">
    <h3>Stok opname (hitung fisik)</h3>
    <label>Bahan / produk
      <select id="oProduct">${S.inventory.map((i) => `<option value="${esc(i.id)}">${esc(i.name)} (tercatat ${i.qty_on_hand} ${esc(i.unit)})</option>`).join("")}</select>
    </label>
    <label>Jumlah fisik yang dihitung <input id="oQty" type="number" min="0" step="0.01" inputmode="decimal" required></label>
    <label>Alasan (opsional) <input id="oReason" maxlength="200" placeholder="Contoh: selisih hitung"></label>
    <button class="btn primary block" type="submit">Simpan penyesuaian</button>
  </form>`;
}

function bindCatatHandlers() {
  on("newSale", "click", () => { S.lastSale = null; renderCatat(); });
  on("toProduk", "click", () => go("produk"));
  on("toProdukBahan", "click", () => { S.produkTab = "bahan"; go("produk"); });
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
  const methodSel = $("fMethod");
  if (methodSel) {
    const toggle = () => {
      const box = $("cashBox");
      if (box) box.style.display = methodSel.value === "cash" ? "block" : "none";
    };
    methodSel.addEventListener("change", toggle);
    toggle();
    on("exactBtn", "click", () => {
      const subtotal = cartTotals();
      const discount = numVal("fDiscount");
      const paid = Math.max(0, subtotal - discount);
      if ($("fPaid")) $("fPaid").value = String(paid);
    });
  }
  on("saveSale", "click", async () => {
    const btn = $("saveSale");
    try {
      btn.disabled = true;
      const discount = numVal("fDiscount");
      const method = $("fMethod").value;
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
      await enterCatat();
      S.lastSale = res.transaction;
      renderCatat();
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
      await enterCatat();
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
      await enterCatat();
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
      await enterCatat();
    } catch (err) {
      toast(err.message);
    }
  });
}

/* ---------- Produk ---------- */

async function enterProduk() {
  setActiveNav("produk");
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
    view().innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`;
  }
}

function renderProduk() {
  const isOwner = S.me.role === "owner";
  const seg = `<div class="seg">
    <button type="button" class="seg-btn ${S.produkTab === "produk" ? "active" : ""}" data-ptab="produk">Produk Jual (${S.products.length})</button>
    <button type="button" class="seg-btn ${S.produkTab === "bahan" ? "active" : ""}" data-ptab="bahan">Bahan Baku (${S.ingredients.length})</button>
  </div>`;
  if (S.produkTab === "produk") {
    let html = seg;
    if (isOwner && S.formProduct === "new") html += renderProductForm(null);
    if (!S.products.length && S.formProduct !== "new") {
      html += `<div class="card"><p class="small muted">Belum ada produk.</p>${isOwner ? '<button class="btn primary block" id="addProduct" type="button">Tambah produk</button>' : ""}</div>`;
    } else {
      html += S.products.map((p) => `
        <div class="card">
          <div class="row">
            <div>
              <div class="title"><b>${esc(p.name)}</b></div>
              <div class="sub small muted">Jual ${rp(p.price)} · HPP ${rp(p.hpp)} · Margin ${p.margin_percent === null ? "-" : esc(p.margin_percent) + "%"}</div>
              <div class="small">${p.hpp_source === "recipe" ? '<span class="badge ok">HPP resep</span>' : '<span class="badge muted">HPP tetap</span>'} ${p.track_stock ? `<span class="badge ${p.low_stock ? "warn" : "muted"}">Stok ${p.stock} ${esc(p.unit)}</span>` : ""}</div>
              ${p.hpp_warning ? `<div class="small" style="color:var(--amber)">${esc(p.hpp_warning)}</div>` : ""}
            </div>
          </div>
          ${isOwner ? `<div class="btn-row" style="margin-top:8px">
            <button class="btn small" type="button" data-editp="${esc(p.id)}">Edit</button>
            <button class="btn small" type="button" data-recipe="${esc(p.id)}">Resep</button>
            <button class="btn small danger" type="button" data-archive="${esc(p.id)}">Arsipkan</button>
          </div>` : ""}
          ${isOwner && S.formProduct === p.id ? renderProductForm(p) : ""}
          ${isOwner && S.recipeOpen === p.id ? renderRecipeEditor(p) : ""}
        </div>`).join("");
      if (isOwner && S.formProduct !== "new") html += `<button class="btn primary block" id="addProduct" type="button">Tambah produk</button>`;
    }
    view().innerHTML = html;
  } else {
    let html = seg;
    if (isOwner && S.ingredientForm === "new") html += renderIngredientForm(null);
    if (!S.ingredients.length && S.ingredientForm !== "new") {
      html += `<div class="card"><p class="small muted">Belum ada bahan baku.</p>${isOwner ? '<button class="btn primary block" id="addIngredient" type="button">Tambah bahan</button>' : ""}</div>`;
    } else {
      html += S.ingredients.map((i) => `
        <div class="card">
          <div class="row">
            <div>
              <div class="title"><b>${esc(i.name)}</b></div>
              <div class="small muted">Modal ${rp(i.cost_per_unit)} / ${esc(i.unit)} · Minimum ${i.min_stock}</div>
              <div class="small"><span class="badge ${i.low_stock ? "warn" : "ok"}">Stok ${i.stock} ${esc(i.unit)}${i.low_stock ? " · menipis" : ""}</span></div>
            </div>
          </div>
          ${isOwner ? `<div class="btn-row" style="margin-top:8px">
            <button class="btn small" type="button" data-editi="${esc(i.id)}">Edit</button>
            <button class="btn small" type="button" data-buy="${esc(i.id)}">Beli / tambah stok</button>
          </div>` : ""}
          ${isOwner && S.ingredientForm === i.id ? renderIngredientForm(i) : ""}
          ${isOwner && S.purchaseFor === i.id ? renderPurchaseForm(i) : ""}
        </div>`).join("");
      if (isOwner && S.ingredientForm !== "new") html += `<button class="btn primary block" id="addIngredient" type="button">Tambah bahan</button>`;
    }
    view().innerHTML = html;
  }
  each("[data-ptab]", "click", (e, el) => { S.produkTab = el.dataset.ptab; S.formProduct = null; S.ingredientForm = null; S.purchaseFor = null; renderProduk(); });
  bindProdukHandlers();
}

function renderProductForm(p) {
  const cats = S.categories.map((c) => `<option value="${esc(c.id)}" ${p && p.category_id === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  return `<form class="stack" data-pform="${p ? esc(p.id) : "new"}" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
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
    <p class="small muted">HPP tetap dipakai bila produk belum punya resep. Jika resep diisi, HPP dihitung dari bahan.</p>
    <div class="btn-row">
      <button class="btn primary" type="submit">Simpan</button>
      <button class="btn" type="button" data-cancel-form="1">Batal</button>
    </div>
  </form>`;
}

function renderRecipeEditor(p) {
  const rf = S.recipeForm || { yield_qty: 1, waste_pct: 0, items: [] };
  const rows = rf.items.map((it, idx) => `
    <div class="row rf-row" style="gap:6px">
      <select class="rf-ing" data-idx="${idx}" style="flex:1">
        ${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === it.ingredient_id ? "selected" : ""}>${esc(i.name)} (${esc(i.unit)})</option>`).join("")}
      </select>
      <input class="rf-qty" data-idx="${idx}" type="number" min="0" step="0.01" value="${it.qty}" style="width:90px" aria-label="Jumlah bahan">
      <button class="btn small danger" type="button" data-rfremove="${idx}" aria-label="Hapus bahan">×</button>
    </div>`).join("");
  return `<form class="stack" id="recipeForm" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
    <h3>Resep: ${esc(p.name)}</h3>
    <p class="small muted">HPP per porsi = (total biaya bahan × (1 + waste%)) ÷ hasil produksi. HPP sekarang: <b>${rp(p.hpp)}</b></p>
    <div class="grid2">
      <label>Hasil produksi (porsi) <input id="rfYield" type="number" min="0.01" step="0.01" value="${rf.yield_qty}"></label>
      <label>Waste (%) <input id="rfWaste" type="number" min="0" max="100" step="0.1" value="${rf.waste_pct}"></label>
    </div>
    <div class="stack">${rows || '<p class="small muted">Belum ada bahan.</p>'}</div>
    <div class="btn-row">
      <button class="btn small" type="button" id="rfAdd">Tambah bahan</button>
      <button class="btn small primary" type="submit">Simpan resep</button>
      <button class="btn small" type="button" id="rfCancel">Tutup</button>
    </div>
  </form>`;
}

function renderIngredientForm(i) {
  return `<form class="stack" data-iform="${i ? esc(i.id) : "new"}" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
    <label>Nama bahan <input class="if" data-f="name" value="${i ? esc(i.name) : ""}" required maxlength="80"></label>
    <div class="grid2">
      <label>Satuan dasar <select class="if" data-f="unit">${options(UNITS, i ? i.unit : "g")}</select></label>
      <label>Harga modal per satuan (Rp) <input class="if" data-f="cost_per_unit" type="number" min="0" inputmode="numeric" value="${i ? i.cost_per_unit : 0}"></label>
    </div>
    <label>Stok minimum <input class="if" data-f="min_stock" type="number" min="0" step="0.01" value="${i ? i.min_stock : 0}"></label>
    <p class="small muted">Harga modal per satuan diperbarui otomatis saat Anda mencatat pembelian bahan.</p>
    <div class="btn-row">
      <button class="btn primary" type="submit">Simpan</button>
      <button class="btn" type="button" data-cancel-ing="1">Batal</button>
    </div>
  </form>`;
}

function renderPurchaseForm(ing) {
  return `<form class="stack" data-buyform="${esc(ing.id)}" style="margin-top:10px;border-top:1px solid var(--line);padding-top:10px">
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
      <button class="btn primary" type="submit">Simpan stok masuk</button>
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
      if (!S.ingredients.length) toast("Tambahkan bahan baku dulu di tab Bahan.");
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
  if (S.me.role !== "owner") { view().innerHTML = `<div class="card"><p>Laporan hanya untuk pemilik usaha.</p></div>`; return; }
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
    view().innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`;
  }
}

function renderLaporan() {
  const r = S.report;
  const s = r.summary;
  const sim = S.simInputs || { price_change_pct: 0, volume_change_pct: 0, ingredient_cost_change_pct: 0, discount_pct: 0 };
  const ds = S.deadStock || { slow_moving_products: [], expiring_lots: [], slow_ingredients: [] };
  view().innerHTML = `
    <div class="seg">
      <button type="button" class="seg-btn ${S.period === 7 ? "active" : ""}" data-period="7">7 hari</button>
      <button type="button" class="seg-btn ${S.period === 30 ? "active" : ""}" data-period="30">30 hari</button>
    </div>
    <p class="small muted">Periode ${esc(r.from)} s/d ${esc(r.to)}</p>
    <div class="card hero">
      <div class="label">Estimasi laba periode ini</div>
      <div class="big">${rp(s.estimated_profit)}</div>
      <div class="split"><span>Penjualan <b>${rp(s.sales_total)}</b></span><span>HPP <b>${rp(s.cogs_total)}</b></span><span>Pengeluaran <b>${rp(s.expenses_total)}</b></span></div>
    </div>
    <div class="grid2">
      <div class="stat"><div class="label">Laba kotor</div><div class="value">${rp(s.gross_profit)}</div></div>
      <div class="stat"><div class="label">Transaksi</div><div class="value">${s.transaction_count}</div></div>
      <div class="stat"><div class="label">Penjualan tunai</div><div class="value">${rp(s.cash_sales)}</div></div>
      <div class="stat"><div class="label">Belum dibayar</div><div class="value">${rp(s.unpaid_total)}</div></div>
    </div>
    <p class="small muted" style="margin-top:8px">${esc(s.profit_note)}</p>

    <div class="card">
      <h3>Produk paling menguntungkan</h3>
      ${r.top_products.length ? r.top_products.slice(0, 5).map((p) => `
        <div class="kv"><span class="k">${esc(p.name)} <span class="small">(${p.qty_sold} terjual)</span></span><span class="v">${rp(p.gross_profit)}</span></div>`).join("") : '<p class="small muted">Belum ada penjualan di periode ini.</p>'}
    </div>
    <div class="card">
      <h3>Pengeluaran per kategori</h3>
      ${r.expenses_by_category.length ? r.expenses_by_category.map((c) => `<div class="kv"><span class="k">${esc(c.category)}</span><span class="v">${rp(c.total)}</span></div>`).join("") : '<p class="small muted">Belum ada pengeluaran.</p>'}
    </div>
    <div class="card">
      <h3>Ekspor CSV</h3>
      <div class="btn-row">
        <button class="btn small" type="button" data-csv="sales">Penjualan</button>
        <button class="btn small" type="button" data-csv="expenses">Pengeluaran</button>
        <button class="btn small" type="button" data-csv="products">Produk</button>
      </div>
    </div>

    <h2>Perhatian & saran</h2>
    ${S.insights.slice(0, 4).map((c) => `
      <div class="card insight ${esc(c.severity)}">
        <h3>${esc(c.title)}</h3>
        <p class="small">${esc(c.body)}</p>
        <div class="action">${esc(c.suggested_action)}</div>
      </div>`).join("") || '<p class="small muted">Belum ada saran.</p>'}

    <div class="card">
      <h3>Stok mati & mendekati kedaluwarsa</h3>
      ${ds.expiring_lots.length ? ds.expiring_lots.map((l) => `<div class="list-item"><div class="title">${esc(l.name)} — ${l.qty} ${esc(l.unit)}</div><div class="sub">Kedaluwarsa ${esc(l.expires_at)} (${l.days_left} hari lagi) · nilai berisiko ${rp(l.value_at_risk)}</div><div class="sub">${esc(l.suggestion)}</div></div>`).join("") : ""}
      ${ds.slow_moving_products.length ? ds.slow_moving_products.slice(0, 5).map((p) => `<div class="list-item"><div class="title">${esc(p.name)}</div><div class="sub">Tidak terjual 14 hari terakhir · ${esc(p.suggestion)}</div></div>`).join("") : ""}
      ${ds.slow_ingredients.length ? ds.slow_ingredients.slice(0, 5).map((p) => `<div class="list-item"><div class="title">${esc(p.name)} — sisa ${p.stock} ${esc(p.unit)}</div><div class="sub">Tidak terpakai 14 hari terakhir · nilai ${rp(p.value_at_risk)}</div><div class="sub">${esc(p.suggestion)}</div></div>`).join("") : ""}
      ${!ds.expiring_lots.length && !ds.slow_moving_products.length && !ds.slow_ingredients.length ? '<p class="small muted">Tidak ada stok mati atau mendekati kedaluwarsa.</p>' : ""}
    </div>

    <div class="card">
      <h3>Tanya usaha (Copilot)</h3>
      <p class="small muted">Jawaban dihitung langsung dari data usaha Anda dengan aturan. AI bahasa belum terhubung.</p>
      <form id="copilotForm" class="stack">
        <input id="fQuestion" maxlength="300" placeholder="Contoh: Berapa keuntungan saya hari ini?" required>
        <button class="btn primary" type="submit">Tanya</button>
      </form>
      <div class="btn-row" style="margin-top:8px">
        <button class="btn small" type="button" data-q="Berapa keuntungan saya hari ini?">Laba hari ini</button>
        <button class="btn small" type="button" data-q="Produk mana yang paling menguntungkan?">Produk terbaik</button>
        <button class="btn small" type="button" data-q="Bahan baku apa yang stoknya menipis?">Stok bahan</button>
      </div>
      ${S.copilotAnswer ? `<pre class="answer">${esc(S.copilotAnswer.answer)}</pre><p class="small muted">${esc(S.copilotAnswer.note)}</p>` : ""}
    </div>

    <div class="card">
      <h3>Simulasi usaha</h3>
      <p class="small muted">Uji perubahan harga, diskon, jumlah terjual, atau harga bahan. Dasar: penjualan ${esc(r.from)} s/d ${esc(r.to)} dan pengeluaran tercatat dianggap biaya tetap.</p>
      <form id="simForm" class="stack">
        <div class="grid2">
          <label>Ubah harga jual (%) <input id="sPrice" type="number" step="0.1" value="${sim.price_change_pct}"></label>
          <label>Ubah jumlah terjual (%) <input id="sVol" type="number" step="0.1" value="${sim.volume_change_pct}"></label>
        </div>
        <div class="grid2">
          <label>Ubah harga bahan (%) <input id="sCost" type="number" step="0.1" value="${sim.ingredient_cost_change_pct}"></label>
          <label>Diskon (%) <input id="sDisc" type="number" step="0.1" min="0" max="90" value="${sim.discount_pct}"></label>
        </div>
        <button class="btn" type="submit">Hitung simulasi</button>
      </form>
      ${S.simResult ? `
        <div class="receipt">
          <div class="kv"><span class="k">Omzet sekarang</span><span class="v">${rp(S.simResult.base.revenue)}</span></div>
          <div class="kv"><span class="k">Omzet simulasi</span><span class="v">${rp(S.simResult.scenario.revenue)}</span></div>
          <div class="kv"><span class="k">Estimasi laba sekarang</span><span class="v">${rp(S.simResult.base.estimated_profit)}</span></div>
          <div class="kv"><span class="k">Estimasi laba simulasi</span><span class="v">${rp(S.simResult.scenario.estimated_profit)}</span></div>
          <div class="kv"><span class="k">Titik impas</span><span class="v">${S.simResult.break_even.units_per_day === null ? "-" : `${S.simResult.break_even.units_per_day} unit/hari`}</span></div>
          <p class="small muted">${esc(S.simResult.break_even.note)} ${esc(S.simResult.assumptions.note)}</p>
        </div>` : ""}
    </div>`;

  each("[data-period]", "click", (e, el) => { S.period = Number(el.dataset.period); enterLaporan(); });
  each("[data-csv]", "click", (e, el) => downloadCsv(el.dataset.csv));
  each("[data-q]", "click", (e, el) => { $("fQuestion").value = el.dataset.q; $("copilotForm").requestSubmit(); });
  on("copilotForm", "submit", async (e) => {
    e.preventDefault();
    try {
      S.copilotAnswer = await api("POST", "/v1/copilot", { question: $("fQuestion").value.trim() });
      renderLaporan();
    } catch (err) {
      toast(err.message);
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
    view().innerHTML = `<div class="card"><p>${esc(err.message)}</p></div>`;
  }
}

function renderUsaha() {
  const isOwner = S.me.role === "owner";
  const b = S.me.business;
  const tzKey = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" }[b.timezone] || "WIB";
  const p = S.closingPreview;
  view().innerHTML = `
    <div class="card">
      <h3>Tutup buku hari ini (${esc(p.business_date)})</h3>
      ${p.already_closed ? `
        <div class="kv"><span class="k">Perkiraan kas</span><span class="v">${rp(p.closing.expected_cash)}</span></div>
        <div class="kv"><span class="k">Uang di laci</span><span class="v">${rp(p.closing.counted_cash)}</span></div>
        <div class="kv"><span class="k">Selisih</span><span class="v">${rp(p.closing.difference)}</span></div>
        <p class="small muted">Catatan: ${esc(p.closing.note || "-")}. Hari ini sudah ditutup. Data hari ini terkunci.</p>
      ` : `
        <div class="kv"><span class="k">Kas awal</span><span class="v">${rp(p.opening_cash)}</span></div>
        <div class="kv"><span class="k">Penjualan tunai</span><span class="v">+ ${rp(p.cash_sales)}</span></div>
        <div class="kv"><span class="k">Pengeluaran dari kas</span><span class="v">− ${rp(p.cash_expenses)}</span></div>
        <div class="kv"><span class="k"><b>Kas yang diharapkan</b></span><span class="v">${rp(p.expected_cash)}</span></div>
        <p class="small muted">Tagihan belum dibayar dan pembayaran QRIS/transfer tidak masuk hitungan kas laci.</p>
        <form id="closingForm" class="stack">
          <label>Uang di laci (dihitung) <input id="cCounted" type="number" min="0" inputmode="numeric" required></label>
          <label>Catatan selisih (wajib bila uang tidak sama dengan perkiraan) <input id="cNote" maxlength="300"></label>
          <button class="btn primary block" type="submit">Tutup buku</button>
        </form>
      `}
    </div>
    <div class="card">
      <h3>Riwayat tutup buku</h3>
      ${S.closings.length ? S.closings.map((c) => `
        <div class="list-item">
          <div class="row"><span class="title">${esc(c.business_date)}</span><span class="num"><b>${rp(c.counted_cash)}</b></span></div>
          <div class="sub">Perkiraan ${rp(c.expected_cash)} · selisih <span class="badge ${c.difference === 0 ? "ok" : "warn"}">${rp(c.difference)}</span>${c.note ? ` · ${esc(c.note)}` : ""}</div>
        </div>`).join("") : '<p class="small muted">Belum ada tutup buku.</p>'}
    </div>
    ${isOwner ? `
    <div class="card">
      <h3>Pengaturan usaha</h3>
      <form id="bizEditForm" class="stack">
        <label>Nama usaha <input id="sName" value="${esc(b.name)}" required></label>
        <div class="grid2">
          <label>Zona waktu
            <select id="sTz">${["WIB", "WITA", "WIT"].map((z) => `<option value="${z}" ${z === tzKey ? "selected" : ""}>${z}</option>`).join("")}</select>
          </label>
          <label>Jam mulai hari <input id="sDayStart" type="number" min="0" max="12" value="${b.day_start_hour}"></label>
        </div>
        <div class="grid2">
          <label>Toleransi selisih kas (Rp) <input id="sTol" type="number" min="0" value="${b.cash_tolerance}"></label>
          <label>Nomor usaha <input id="sPhone" value="${esc(b.phone || "")}"></label>
        </div>
        <label>Alamat <input id="sAddress" value="${esc(b.address || "")}"></label>
        <button class="btn primary" type="submit">Simpan pengaturan</button>
      </form>
    </div>
    <div class="card">
      <h3>Staf / kasir</h3>
      ${S.members.map((m) => `<div class="list-item row"><span>${esc(m.name)} <span class="small muted">${esc(m.phone)}</span></span><span class="badge ${m.role === "owner" ? "ok" : "muted"}">${esc(ROLE_LABEL[m.role] || m.role)}</span></div>`).join("")}
      <p class="small muted" style="margin-top:8px">Kasir bisa mencatat penjualan, pengeluaran, dan tutup buku. Kasir tidak bisa melihat laporan laba atau mengubah produk.</p>
      <form id="memberForm" class="stack">
        <div class="grid2">
          <label>Nama kasir <input id="mName" required maxlength="80"></label>
          <label>Nomor HP <input id="mPhone" inputmode="tel" placeholder="0812..." required></label>
        </div>
        <label>PIN kasir (4-6 angka) <input id="mPin" type="password" inputmode="numeric" maxlength="6" required></label>
        <button class="btn" type="submit">Tambah kasir</button>
      </form>
    </div>
    <div class="card">
      <h3>Ganti PIN</h3>
      <form id="pinForm" class="stack">
        <div class="grid2">
          <label>PIN lama <input id="oldPin" type="password" inputmode="numeric" maxlength="6" required></label>
          <label>PIN baru <input id="newPin" type="password" inputmode="numeric" maxlength="6" required></label>
        </div>
        <button class="btn" type="submit">Ganti PIN</button>
      </form>
    </div>` : ""}
    <button class="btn danger block" id="logoutBtn2" type="button">Keluar</button>`;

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
