// Produk & Bahan: products, recipes, ingredients, and purchases.
import { S, view } from "../state.js";
import { t } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, fmtMoney, pageHead, loadingView, errorView, emptyState,
  numVal, options, toast, initials,
} from "../components/ui.js";
import { api } from "../services/api.js";
import { setActiveNav } from "../shell.js";

const UNITS = ["porsi", "gelas", "pcs", "botol", "bungkus", "buah", "potong", "butir", "lembar", "g", "kg", "ml", "l"];

export async function enterProduk() {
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

export function renderProduk() {
  const isOwner = S.me.role === "owner";
  const seg = `<div class="seg">
    <button type="button" class="seg-btn ${S.produkTab === "produk" ? "active" : ""}" data-ptab="produk">${icon("store")}<span>${esc(t("produk.tabProducts", { count: S.products.length }))}</span></button>
    <button type="button" class="seg-btn ${S.produkTab === "bahan" ? "active" : ""}" data-ptab="bahan">${icon("box")}<span>${esc(t("produk.tabIngredients", { count: S.ingredients.length }))}</span></button>
  </div>`;
  const hasItems = S.produkTab === "produk" ? S.products.length > 0 : S.ingredients.length > 0;
  const search = hasItems
    ? `<div class="search-box">
        <span class="search-ic" aria-hidden="true">${icon("search")}</span>
        <input id="produkSearch" type="search" value="${esc(S.produkQuery || "")}" placeholder="${esc(t("produk.searchPlaceholder"))}" aria-label="${esc(t("produk.searchAria"))}" maxlength="60" autocomplete="off">
        <span class="search-count num" id="searchCount" aria-live="polite"></span>
      </div>`
    : "";
  let html = `${pageHead(t("produk.title"), t("produk.sub"))}${seg}${search}`;
  if (S.produkTab === "produk") {
    if (isOwner && S.formProduct === "new") html += `<div class="card">${renderProductForm(null)}</div>`;
    if (!S.products.length && S.formProduct !== "new") {
      html += `<div class="card">${emptyState("store", t("produk.emptyProductsTitle"), t("produk.emptyProductsText"), isOwner ? `<button class="btn primary" id="addProduct" type="button">${icon("plus")} ${esc(t("produk.addProduct"))}</button>` : "")}</div>`;
    } else {
      html += `<div class="card-grid">${S.products.map((p) => `
        <div class="card item-card" data-name="${esc(p.name.toLowerCase())}">
          <div class="item-head">
            <span class="avatar">${esc(initials(p.name))}</span>
            <div class="item-main">
              <div class="item-title">${esc(p.name)}</div>
              <div class="item-sub">${esc(t("produk.hpp", { hpp: fmtMoney(p.hpp), margin: p.margin_percent === null ? t("produk.marginNone") : `${p.margin_percent}%` }))}</div>
            </div>
            <div class="item-side">
              <div class="item-price num">${fmtMoney(p.price)}</div>
              <div class="tiny">${esc(t("produk.sellPrice"))}</div>
            </div>
          </div>
          <div class="tag-row">
            ${p.hpp_source === "recipe" ? `<span class="badge ok">${esc(t("produk.badgeRecipe"))}</span>` : `<span class="badge muted">${esc(t("produk.badgeFixed"))}</span>`}
            ${p.track_stock ? `<span class="badge ${p.low_stock ? "warn" : "muted"}">${esc(t("produk.badgeStock", { qty: p.stock, unit: p.unit }))}${p.low_stock ? esc(t("produk.badgeLow")) : ""}</span>` : ""}
          </div>
          ${p.hpp_warning ? `<div class="inline-warn">${icon("alert")}<span>${esc(p.hpp_warning)}</span></div>` : ""}
          ${isOwner ? `<div class="btn-row" style="margin-top:10px">
            <button class="btn small" type="button" data-editp="${esc(p.id)}">${icon("edit")} ${esc(t("produk.edit"))}</button>
            <button class="btn small" type="button" data-recipe="${esc(p.id)}">${icon("receipt")} ${esc(t("produk.recipe"))}</button>
            <button class="btn small danger" type="button" data-archive="${esc(p.id)}">${icon("archive")} ${esc(t("produk.archive"))}</button>
          </div>` : ""}
          ${isOwner && S.formProduct === p.id ? renderProductForm(p) : ""}
          ${isOwner && S.recipeOpen === p.id ? renderRecipeEditor(p) : ""}
        </div>`).join("")}</div>`;
      if (isOwner && S.formProduct !== "new") html += `<button class="btn soft block" id="addProduct" type="button">${icon("plus")} ${esc(t("produk.addProduct"))}</button>`;
    }
  } else {
    if (isOwner && S.ingredientForm === "new") html += `<div class="card">${renderIngredientForm(null)}</div>`;
    if (!S.ingredients.length && S.ingredientForm !== "new") {
      html += `<div class="card">${emptyState("box", t("produk.emptyIngredientsTitle"), t("produk.emptyIngredientsText"), isOwner ? `<button class="btn primary" id="addIngredient" type="button">${icon("plus")} ${esc(t("produk.addIngredient"))}</button>` : "")}</div>`;
    } else {
      html += `<div class="card-grid">${S.ingredients.map((i) => `
        <div class="card item-card" data-name="${esc(i.name.toLowerCase())}">
          <div class="item-head">
            <span class="avatar blue">${esc(initials(i.name))}</span>
            <div class="item-main">
              <div class="item-title">${esc(i.name)}</div>
              <div class="item-sub">${esc(t("produk.ingredientSub", { cost: fmtMoney(i.cost_per_unit), unit: i.unit, min: i.min_stock }))}</div>
            </div>
            <div class="item-side">
              <span class="badge ${i.low_stock ? "warn" : "ok"}">${esc(t("produk.stockBadge", { qty: i.stock, unit: i.unit }))}</span>
              ${i.low_stock ? `<div class="tiny low-note">${esc(t("produk.low"))}</div>` : ""}
            </div>
          </div>
          ${isOwner ? `<div class="btn-row" style="margin-top:10px">
            <button class="btn small" type="button" data-editi="${esc(i.id)}">${icon("edit")} ${esc(t("produk.edit"))}</button>
            <button class="btn small" type="button" data-buy="${esc(i.id)}">${icon("plus")} ${esc(t("produk.buy"))}</button>
            <button class="btn small" type="button" data-waste="${esc(i.id)}">${icon("trash")} ${esc(t("produk.waste"))}</button>
          </div>` : ""}
          ${isOwner && S.ingredientForm === i.id ? renderIngredientForm(i) : ""}
          ${isOwner && S.purchaseFor === i.id ? renderPurchaseForm(i) : ""}
          ${isOwner && S.wasteFor === i.id ? renderWasteForm(i) : ""}
        </div>`).join("")}</div>`;
      if (isOwner && S.ingredientForm !== "new") html += `<button class="btn soft block" id="addIngredient" type="button">${icon("plus")} ${esc(t("produk.addIngredient"))}</button>`;
    }
  }
  if (hasItems) {
    html += `<div class="card hidden" id="searchEmpty">${emptyState("search", t("produk.searchEmptyTitle"), t("produk.searchEmptyText"), `<button class="btn small" type="button" id="clearSearch">${esc(t("produk.searchClear"))}</button>`)}</div>`;
  }
  view().innerHTML = html;
  each("[data-ptab]", "click", (e, el) => {
    S.produkTab = el.dataset.ptab;
    S.formProduct = null;
    S.ingredientForm = null;
    S.purchaseFor = null;
    S.wasteFor = null;
    S.produkQuery = "";
    renderProduk();
  });
  bindProdukHandlers();
  applyProdukFilter();
}

// Client-side filter over the loaded products/ingredients. Works on every keystroke without re-render.
function applyProdukFilter() {
  const input = document.getElementById("produkSearch");
  if (!input) return;
  const q = (input.value || "").trim().toLowerCase();
  S.produkQuery = input.value || "";
  let shown = 0;
  let total = 0;
  document.querySelectorAll(".item-card").forEach((card) => {
    total += 1;
    const hit = !q || (card.dataset.name || "").includes(q);
    card.classList.toggle("hidden", !hit);
    if (hit) shown += 1;
  });
  const count = document.getElementById("searchCount");
  if (count) count.textContent = q ? t("produk.searchCount", { shown, total }) : "";
  const empty = document.getElementById("searchEmpty");
  if (empty) empty.classList.toggle("hidden", !(q && shown === 0));
}

function renderProductForm(p) {
  const cats = S.categories.map((c) => `<option value="${esc(c.id)}" ${p && p.category_id === c.id ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  return `<form class="inline-form" data-pform="${p ? esc(p.id) : "new"}" ${p ? "" : 'style="margin-top:0;padding-top:0;border-top:0"'}>
    <h3>${esc(t(p ? "pform.editTitle" : "pform.newTitle"))}</h3>
    <label>${esc(t("pform.name"))} <input class="pf" data-f="name" value="${p ? esc(p.name) : ""}" required maxlength="80"></label>
    <label>${esc(t("pform.category"))} <select class="pf" data-f="category_id"><option value="">${esc(t("pform.noCategory"))}</option>${cats}</select></label>
    <div class="grid2">
      <label>${esc(t("pform.price"))} <input class="pf" data-f="price" type="number" min="0" inputmode="numeric" value="${p ? p.price : 0}"></label>
      <label>${esc(t("pform.unit"))} <select class="pf" data-f="unit">${options(UNITS, p ? p.unit : "porsi")}</select></label>
    </div>
    <div class="grid2">
      <label>${esc(t("pform.fixedHpp"))} <input class="pf" data-f="fixed_hpp" type="number" min="0" inputmode="numeric" value="${p ? p.fixed_hpp : 0}"></label>
      <label>${esc(t("pform.minStock"))} <input class="pf" data-f="min_stock" type="number" min="0" step="0.01" value="${p ? p.min_stock : 0}"></label>
    </div>
    <label class="check"><input class="pf" data-f="track_stock" type="checkbox" ${p && p.track_stock ? "checked" : ""}> ${esc(t("pform.trackStock"))}</label>
    <p class="field-hint">${icon("info")}<span>${esc(t("pform.hint"))}</span></p>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} ${esc(t("pform.save"))}</button>
      <button class="btn" type="button" data-cancel-form="1">${esc(t("pform.cancel"))}</button>
    </div>
  </form>`;
}

function renderRecipeEditor(p) {
  const rf = S.recipeForm || { yield_qty: 1, waste_pct: 0, items: [] };
  const rows = rf.items.map((it, idx) => `
    <div class="rf-row">
      <select class="rf-ing" data-idx="${idx}" aria-label="${esc(t("recipe.ingredientAria"))}">
        ${S.ingredients.map((i) => `<option value="${esc(i.id)}" ${i.id === it.ingredient_id ? "selected" : ""}>${esc(i.name)} (${esc(i.unit)})</option>`).join("")}
      </select>
      <input class="rf-qty" data-idx="${idx}" type="number" min="0" step="0.01" value="${it.qty}" aria-label="${esc(t("recipe.qtyAria"))}">
      <button class="btn small danger" type="button" data-rfremove="${idx}" aria-label="${esc(t("recipe.removeAria"))}">${icon("x")}</button>
    </div>`).join("");
  return `<form class="inline-form" id="recipeForm">
    <h3>${esc(t("recipe.title", { name: p.name }))}</h3>
    <p class="field-hint">${icon("info")}<span>${esc(t("recipe.hint", { hpp: fmtMoney(p.hpp) }))}</span></p>
    <div class="grid2">
      <label>${esc(t("recipe.yield"))} <input id="rfYield" type="number" min="0.01" step="0.01" value="${rf.yield_qty}"></label>
      <label>${esc(t("recipe.waste"))} <input id="rfWaste" type="number" min="0" max="100" step="0.1" value="${rf.waste_pct}"></label>
    </div>
    <div class="stack">${rows || `<p class="field-hint">${esc(t("recipe.empty"))}</p>`}</div>
    <div class="btn-row">
      <button class="btn small" type="button" id="rfAdd">${icon("plus")} ${esc(t("recipe.add"))}</button>
      <button class="btn small primary" type="submit">${icon("check")} ${esc(t("recipe.save"))}</button>
      <button class="btn small" type="button" id="rfCancel">${esc(t("recipe.close"))}</button>
    </div>
  </form>`;
}

function renderIngredientForm(i) {
  return `<form class="inline-form" data-iform="${i ? esc(i.id) : "new"}" ${i ? "" : 'style="margin-top:0;padding-top:0;border-top:0"'}>
    <h3>${esc(t(i ? "iform.editTitle" : "iform.newTitle"))}</h3>
    <label>${esc(t("iform.name"))} <input class="if" data-f="name" value="${i ? esc(i.name) : ""}" required maxlength="80"></label>
    <div class="grid2">
      <label>${esc(t("iform.unit"))} <select class="if" data-f="unit">${options(UNITS, i ? i.unit : "g")}</select></label>
      <label>${esc(t("iform.cost"))} <input class="if" data-f="cost_per_unit" type="number" min="0" inputmode="numeric" value="${i ? i.cost_per_unit : 0}"></label>
    </div>
    <label>${esc(t("iform.minStock"))} <input class="if" data-f="min_stock" type="number" min="0" step="0.01" value="${i ? i.min_stock : 0}"></label>
    <p class="field-hint">${icon("info")}<span>${esc(t("iform.hint"))}</span></p>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} ${esc(t("iform.save"))}</button>
      <button class="btn" type="button" data-cancel-ing="1">${esc(t("iform.cancel"))}</button>
    </div>
  </form>`;
}

function renderPurchaseForm(ing) {
  return `<form class="inline-form" data-buyform="${esc(ing.id)}">
    <h3>${esc(t("buyform.title", { name: ing.name }))}</h3>
    <div class="grid2">
      <label>${esc(t("buyform.qty"))} <input class="bf" data-f="qty" type="number" min="0.01" step="0.01" required></label>
      <label>${esc(t("buyform.unit"))} <select class="bf" data-f="unit">${options(UNITS, ing.unit)}</select></label>
    </div>
    <div class="grid2">
      <label>${esc(t("buyform.total"))} <input class="bf" data-f="total_cost" type="number" min="1" inputmode="numeric" required></label>
      <label>${esc(t("buyform.expiry"))} <input class="bf" data-f="expires_at" type="date"></label>
    </div>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} ${esc(t("buyform.save"))}</button>
      <button class="btn" type="button" data-cancel-buy="1">${esc(t("buyform.cancel"))}</button>
    </div>
  </form>`;
}

function renderWasteForm(ing) {
  return `<form class="inline-form" data-wasteform="${esc(ing.id)}">
    <h3>${esc(t("produk.wasteTitle", { name: ing.name }))}</h3>
    <div class="grid2">
      <label>${esc(t("waste.qty", { unit: ing.unit }))} <input class="wf" data-f="qty" type="number" min="0.01" step="0.01" inputmode="decimal" required></label>
      <label>${esc(t("waste.reason"))} <input class="wf" data-f="reason" maxlength="200" minlength="2" placeholder="${esc(t("waste.reasonPlaceholder"))}" required></label>
    </div>
    <p class="field-hint">${icon("info")}<span>${esc(t("waste.hint"))}</span></p>
    <div class="btn-row">
      <button class="btn primary" type="submit">${icon("check")} ${esc(t("waste.save"))}</button>
      <button class="btn" type="button" data-cancel-waste="1">${esc(t("waste.cancel"))}</button>
    </div>
  </form>`;
}

function bindProdukHandlers() {
  on("produkSearch", "input", () => applyProdukFilter());
  on("clearSearch", "click", () => {
    const input = document.getElementById("produkSearch");
    if (input) {
      input.value = "";
      input.focus();
    }
    applyProdukFilter();
  });
  on("addProduct", "click", () => { S.formProduct = "new"; S.recipeOpen = null; S.produkTab = "produk"; renderProduk(); });
  on("addIngredient", "click", () => { S.ingredientForm = "new"; S.purchaseFor = null; S.produkTab = "bahan"; renderProduk(); });
  each("[data-editp]", "click", (e, el) => { S.formProduct = el.dataset.editp; S.recipeOpen = null; renderProduk(); });
  each("[data-archive]", "click", async (e, el) => {
    if (!window.confirm(t("produk.archiveConfirm"))) return;
    try {
      await api("POST", `/v1/products/${el.dataset.archive}/archive`);
      toast(t("produk.archivedToast"));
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
        toast(t("pform.savedToast"));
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
      toast(t("iform.savedToast"));
      S.ingredientForm = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });

  each("[data-editi]", "click", (e, el) => { S.ingredientForm = el.dataset.editi; S.purchaseFor = null; S.wasteFor = null; renderProduk(); });
  each("[data-buy]", "click", (e, el) => { S.purchaseFor = el.dataset.buy; S.ingredientForm = null; S.wasteFor = null; renderProduk(); });
  each("[data-waste]", "click", (e, el) => { S.wasteFor = S.wasteFor === el.dataset.waste ? null : el.dataset.waste; S.ingredientForm = null; S.purchaseFor = null; renderProduk(); });
  each("[data-cancel-waste]", "click", () => { S.wasteFor = null; renderProduk(); });
  each("[data-wasteform]", "submit", async (e, form) => {
    e.preventDefault();
    const g = (f) => form.querySelector(`.wf[data-f="${f}"]`);
    const ing = S.ingredients.find((x) => x.id === form.dataset.wasteform);
    try {
      const res = await api("POST", "/v1/inventory/waste", {
        product_id: form.dataset.wasteform,
        qty: Number(g("qty").value),
        reason: g("reason").value.trim(),
      });
      toast(t("waste.savedToast", { qty: res.qty_on_hand, unit: ing ? ing.unit : "" }));
      S.wasteFor = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });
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
      toast(t("buyform.savedToast", { cost: fmtMoney(res.unit_cost), unit: res.unit }));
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
      if (!S.ingredients.length) toast(t("recipe.noIngredientsToast"));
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
    if (!S.ingredients.length) return toast(t("recipe.noIngredientsShort"));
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
      toast(t("recipe.savedToast", { hpp: fmtMoney(res.product.hpp) }));
      S.recipeOpen = null;
      await enterProduk();
    } catch (err) {
      toast(err.message);
    }
  });
}
