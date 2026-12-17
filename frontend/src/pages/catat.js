// Catat: sale, expense, stock in, and stock count forms.
import { S, $, view } from "../state.js";
import { t } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, fmtMoney, fmtDate, pageHead, loadingView, errorView, emptyState, methodLabel,
  numVal, options, toast, uid,
} from "../components/ui.js";
import { api } from "../services/api.js";
import { setActiveNav } from "../shell.js";
import { go } from "../navigation.js";

const UNITS = ["porsi", "gelas", "pcs", "botol", "bungkus", "buah", "potong", "butir", "lembar", "g", "kg", "ml", "l"];

export async function enterCatat(quiet = false) {
  setActiveNav("catat");
  if (!quiet) loadingView();
  try {
    const isOwner = S.me.role === "owner";
    const [prod, ing, cats, inv, exp] = await Promise.all([
      api("GET", "/v1/products?kind=product"),
      api("GET", "/v1/products?kind=ingredient"),
      api("GET", "/v1/categories?kind=expense"),
      api("GET", "/v1/inventory"),
      api("GET", "/v1/expenses?limit=10"),
    ]);
    S.products = prod.products;
    S.ingredients = ing.products;
    S.expenseCats = cats.categories;
    S.inventory = inv.inventory;
    S.expenses = exp.expenses || [];
    if (!isOwner && S.catatTab === "opname") S.catatTab = "jual";
    renderCatat();
  } catch (err) {
    errorView(err, () => enterCatat());
  }
}

export function cartTotals() {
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

export function renderCatat() {
  const isOwner = S.me.role === "owner";
  let tabs = [["jual", "cart"], ["keluar", "wallet"], ["masuk", "box"], ["opname", "scale"]];
  if (!isOwner) tabs = tabs.filter((tab) => tab[0] !== "opname");
  let body = "";
  if (S.catatTab === "jual") body = renderJualTab();
  else if (S.catatTab === "keluar") body = renderKeluarTab();
  else if (S.catatTab === "masuk") body = renderMasukTab();
  else body = renderOpnameTab();
  view().innerHTML = `
    ${pageHead(t("catat.title"), t("catat.sub"))}
    <div class="seg seg-tabs">${tabs.map(([k, ic]) => `<button type="button" class="seg-btn ${S.catatTab === k ? "active" : ""}" data-tab="${k}">${icon(ic)}<span>${esc(t(`catat.tab.${k}`))}</span></button>`).join("")}</div>
    ${body}`;
  each("[data-tab]", "click", (e, el) => { S.catatTab = el.dataset.tab; renderCatat(); });
  bindCatatHandlers();
}

function renderJualTab() {
  if (S.lastSale) {
    const tr = S.lastSale;
    return `<div class="card receipt-card">
      <div class="success-ring">${icon("check")}</div>
      <h3>${esc(t("jual.saved"))}</h3>
      <p class="page-sub">${esc(t("jual.receipt", { no: tr.receipt_no }))}</p>
      <div class="receipt-box">
        <div class="kv"><span class="k">${esc(t("jual.totalBelanja"))}</span><span class="v num">${fmtMoney(tr.total)}</span></div>
        <div class="kv"><span class="k">${esc(t("jual.paidWith", { method: methodLabel(tr.payment_method) }))}</span><span class="v num">${fmtMoney(tr.amount_paid)}</span></div>
        <div class="kv total"><span class="k">${esc(t("jual.change"))}</span><span class="v num">${fmtMoney(tr.change)}</span></div>
      </div>
      <button class="btn primary block lg" id="newSale" type="button" style="margin-top:12px">${icon("plus")} ${esc(t("jual.newSale"))}</button>
    </div>`;
  }
  const subtotal = cartTotals();
  const itemCount = S.cart.reduce((n, l) => n + l.qty, 0);
  let cartHtml;
  if (S.cart.length) {
    cartHtml = `<div class="card">
      <div class="card-head">
        <h3>${esc(t("jual.cart"))} <span class="count-pill">${itemCount}</span></h3>
        <button class="link-btn" type="button" data-clear="1">${esc(t("jual.clear"))}</button>
      </div>
      ${S.cart.map((line) => {
        const p = S.products.find((x) => x.id === line.product_id);
        if (!p) return "";
        return `<div class="cart-line">
          <div class="list-main">
            <div class="list-title">${esc(p.name)}</div>
            <div class="list-sub num">${fmtMoney(p.price)} × ${line.qty} = <b>${fmtMoney(p.price * line.qty)}</b></div>
          </div>
          <div class="stepper">
            <button class="step-btn" type="button" data-dec="${esc(p.id)}" aria-label="${esc(t("jual.minusAria", { name: p.name }))}">−</button>
            <span class="step-val num">${line.qty}</span>
            <button class="step-btn" type="button" data-inc="${esc(p.id)}" aria-label="${esc(t("jual.plusAria", { name: p.name }))}">+</button>
          </div>
        </div>`;
      }).join("")}
      <div class="divider"></div>
      <div class="stack">
        <label>${esc(t("jual.discount"))} <input id="fDiscount" type="number" min="0" inputmode="numeric" value="0"></label>
        <div>
          <div class="label-text" style="margin-bottom:6px">${esc(t("jual.method"))}</div>
          <div class="choice-row" role="radiogroup" aria-label="${esc(t("jual.method"))}">
            ${["cash", "qris", "transfer", "other", "unpaid"].map((v) => `<label class="choice"><input type="radio" name="fMethod" value="${v}" ${v === "cash" ? "checked" : ""}><span>${esc(methodLabel(v))}</span></label>`).join("")}
          </div>
        </div>
        <div id="cashBox" class="field-group">
          <span class="label-text">${esc(t("jual.cashReceived"))}</span>
          <div class="input-row">
            <input id="fPaid" type="number" min="0" inputmode="numeric" placeholder="0" aria-label="${esc(t("jual.cashReceived"))}">
            <button class="btn" id="exactBtn" type="button">${esc(t("jual.exact"))}</button>
          </div>
        </div>
      </div>
      <div class="divider"></div>
      <div class="total-row"><span class="total-label">${esc(t("jual.total"))}</span><span class="total-value num" id="saleTotal">${fmtMoney(subtotal)}</span></div>
      <p class="field-hint" style="margin:8px 0 12px">${icon("info")}<span>${esc(t("jual.unpaidHint"))}</span></p>
      <button class="btn primary block lg" id="saveSale" type="button">${icon("check")} ${esc(t("jual.save"))}</button>
    </div>`;
  } else {
    cartHtml = `<div class="card empty compact">
      <span class="empty-ic">${icon("cart")}</span>
      <h3>${esc(t("jual.cartEmptyTitle"))}</h3>
      <p>${esc(t("jual.cartEmptyText"))}</p>
    </div>`;
  }
  const productPicker = S.products.length
    ? `<div class="p-grid">${S.products.map((p) => {
        const inCart = S.cart.find((l) => l.product_id === p.id);
        return `<button type="button" class="p-tile" data-add="${esc(p.id)}" aria-label="${esc(t("jual.addAria", { name: p.name }))}">
          <span class="p-badge ${inCart ? "on" : ""}">${inCart ? inCart.qty : icon("plus")}</span>
          <span class="avatar">${esc(p.name.slice(0, 2).toUpperCase())}</span>
          <span class="p-name">${esc(p.name)}</span>
          <span class="p-price num">${fmtMoney(p.price)}</span>
        </button>`;
      }).join("")}</div>`
    : `<div class="card">${emptyState("box", t("jual.noProductsTitle"), t("jual.noProductsText"), `<button class="btn primary" type="button" id="toProduk">${esc(t("jual.goProduk"))}</button>`)}</div>`;
  return `${cartHtml}
    <div class="sec-head"><h2 class="sec-title">${esc(t("jual.pick"))}</h2><span class="sec-hint">${esc(t("jual.menuCount", { count: S.products.length }))}</span></div>
    ${productPicker}`;
}

function renderKeluarTab() {
  const isOwner = S.me.role === "owner";
  const rows = (S.expenses || []).slice(0, 6);
  return `<form id="expenseForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar amber">${icon("wallet")}</span>
      <div><h3>${esc(t("keluar.title"))}</h3><p class="form-sub">${esc(t("keluar.sub"))}</p></div>
    </div>
    <label>${esc(t("keluar.amount"))} <input id="eAmount" class="money-input" type="number" min="1" inputmode="numeric" placeholder="0" required></label>
    <label>${esc(t("keluar.category"))}
      <select id="eCat">${S.expenseCats.map((c) => `<option value="${esc(c.id)}">${esc(c.name)}</option>`).join("")}</select>
    </label>
    <label>${esc(t("keluar.from"))}
      <select id="eFrom">
        <option value="till">${esc(t("keluar.fromTill"))}</option>
        <option value="other">${esc(t("keluar.fromOther"))}</option>
      </select>
    </label>
    <label>${esc(t("keluar.note"))} <input id="eNote" maxlength="200" placeholder="${esc(t("keluar.notePlaceholder"))}"></label>
    <button class="btn primary block lg" type="submit">${icon("check")} ${esc(t("keluar.save"))}</button>
    <p class="field-hint">${icon("info")}<span>${esc(t("keluar.hint"))}</span></p>
  </form>
  <div class="card">
    <div class="card-head"><h3>${icon("receipt")} ${esc(t("keluar.recentTitle"))}</h3><span class="sec-hint">${esc(t("keluar.voidNote"))}</span></div>
    ${rows.length ? rows.map((e) => `
      <div class="list-row">
        <span class="avatar sm ${e.status === "voided" ? "gray" : "amber"}">${icon("wallet")}</span>
        <div class="list-main">
          <div class="list-title">${esc(e.category_name || "-")}${e.note ? ` · ${esc(e.note)}` : ""}</div>
          <div class="list-sub num">${esc(fmtDate(e.business_date))} · ${e.status === "voided" ? `<span class="badge bad">${esc(t("keluar.voidedBadge"))}</span>` : esc(t(`keluar.from${e.paid_from === "till" ? "Till" : "Other"}`))}</div>
        </div>
        <div class="list-side">
          <div class="list-title num">${fmtMoney(e.amount)}</div>
          ${isOwner && e.status === "recorded" && e.business_date === S.me.today ? `<button class="btn small danger" type="button" data-void-exp="${esc(e.id)}">${esc(t("keluar.void"))}</button>` : ""}
        </div>
      </div>`).join("") : emptyState("wallet", t("keluar.recentTitle"), t("keluar.recentEmpty"))}
  </div>`;
}

function renderMasukTab() {
  if (!S.ingredients.length) {
    return `<div class="card">${emptyState("box", t("masuk.emptyTitle"), t("masuk.emptyText"), `<button class="btn primary" type="button" id="toProdukBahan">${esc(t("masuk.go"))}</button>`)}</div>`;
  }
  const sel = S.purchaseFor && S.ingredients.find((i) => i.id === S.purchaseFor) ? S.purchaseFor : S.ingredients[0].id;
  const ing = S.ingredients.find((i) => i.id === sel);
  return `<form id="purchaseForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar blue">${icon("box")}</span>
      <div><h3>${esc(t("masuk.title"))}</h3><p class="form-sub">${esc(t("masuk.sub"))}</p></div>
    </div>
    <label>${esc(t("masuk.ingredient"))}
      <select id="pProduct">${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === sel ? "selected" : ""}>${esc(t("masuk.ingredientOption", { name: i.name, qty: i.stock, unit: i.unit }))}</option>`).join("")}</select>
    </label>
    <div class="grid2">
      <label>${esc(t("masuk.qty"))} <input id="pQty" type="number" min="1" step="0.01" inputmode="decimal" required></label>
      <label>${esc(t("masuk.unit"))}
        <select id="pUnit">${options(UNITS, ing.unit)}</select>
      </label>
    </div>
    <label>${esc(t("masuk.cost"))} <input id="pCost" class="money-input" type="number" min="1" inputmode="numeric" placeholder="0" required></label>
    <div class="grid2">
      <label>${esc(t("masuk.expiry"))} <input id="pExp" type="date"></label>
      <label>${esc(t("masuk.note"))} <input id="pNote" maxlength="200" placeholder="${esc(t("masuk.notePlaceholder"))}"></label>
    </div>
    <button class="btn primary block lg" type="submit">${icon("check")} ${esc(t("masuk.save"))}</button>
    <p class="field-hint">${icon("info")}<span>${esc(t("masuk.hint"))}</span></p>
  </form>`;
}

function renderOpnameTab() {
  if (!S.inventory.length) {
    return `<div class="card">${emptyState("scale", t("opname.emptyTitle"), t("opname.emptyText"))}</div>`;
  }
  return `<form id="opnameForm" class="card form-card stack">
    <div class="form-head">
      <span class="avatar blue">${icon("scale")}</span>
      <div><h3>${esc(t("opname.title"))}</h3><p class="form-sub">${esc(t("opname.sub"))}</p></div>
    </div>
    <label>${esc(t("opname.item"))}
      <select id="oProduct">${S.inventory.map((i) => `<option value="${esc(i.id)}">${esc(t("opname.itemOption", { name: i.name, qty: i.qty_on_hand, unit: i.unit }))}</option>`).join("")}</select>
    </label>
    <label>${esc(t("opname.qty"))} <input id="oQty" class="money-input" type="number" min="0" step="0.01" inputmode="decimal" placeholder="0" required></label>
    <label>${esc(t("opname.reason"))} <input id="oReason" maxlength="200" placeholder="${esc(t("opname.reasonPlaceholder"))}"></label>
    <button class="btn primary block lg" type="submit">${icon("check")} ${esc(t("opname.save"))}</button>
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
    if (el) el.textContent = fmtMoney(Math.max(0, cartTotals() - numVal("fDiscount")));
  });
  on("exactBtn", "click", () => {
    const paid = Math.max(0, cartTotals() - numVal("fDiscount"));
    if ($("fPaid")) $("fPaid").value = String(paid);
  });
  on("saveSale", "click", async () => {
    const btn = $("saveSale");
    try {
      if (btn) btn.disabled = true;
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
      toast(t("jual.savedToast"));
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
        client_id: uid(),
        amount: numVal("eAmount"),
        category_id: $("eCat").value || null,
        paid_from: $("eFrom").value,
        note: $("eNote").value.trim() || undefined,
      });
      toast(t("keluar.savedToast"));
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
    }
  });
  each("[data-void-exp]", "click", async (e, el) => {
    const reason = window.prompt(t("keluar.voidPrompt"));
    if (!reason) return;
    try {
      await api("POST", `/v1/expenses/${el.dataset.voidExp}/void`, { reason });
      toast(t("keluar.voidedToast"));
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
      toast(t("masuk.savedToast", { cost: fmtMoney(res.unit_cost), unit: res.unit }));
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
      toast(res.delta === 0 ? t("opname.sameToast") : t("opname.adjustedToast", { delta: `${res.delta > 0 ? "+" : ""}${res.delta}` }));
      await enterCatat(true);
    } catch (err) {
      toast(err.message);
    }
  });
}
