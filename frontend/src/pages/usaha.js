// Usaha: day closing, closing history, staff/cashiers, shortcuts to settings.
import { S, $, view } from "../state.js";
import { t, fmtMoney, fmtDate } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, pageHead, loadingView, errorView, emptyState, toast, numVal, initials, roleLabel,
} from "../components/ui.js";
import { api } from "../services/api.js";
import { setActiveNav } from "../shell.js";
import { go, logout } from "../navigation.js";

export async function enterUsaha() {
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

export function renderUsaha() {
  const isOwner = S.me.role === "owner";
  const p = S.closingPreview;
  view().innerHTML = `
    ${pageHead(t("usaha.title"), t("usaha.sub"))}
    <div class="usaha-grid">
    <div class="usaha-main">
    <div class="card">
      <div class="card-head">
        <h3>${icon("lock")} ${esc(t("usaha.closingTitle"))}</h3>
        <span class="badge ${p.already_closed ? "ok" : "muted"}">${p.already_closed ? esc(t("usaha.closedBadge")) : esc(fmtDate(p.business_date))}</span>
      </div>
      ${p.already_closed ? `
        <div class="statement">
          <div class="kv"><span class="k">${esc(t("usaha.expectedCash"))}</span><span class="v num">${fmtMoney(p.closing.expected_cash)}</span></div>
          <div class="kv"><span class="k">${esc(t("usaha.countedCash"))}</span><span class="v num">${fmtMoney(p.closing.counted_cash)}</span></div>
          <div class="kv total"><span class="k">${esc(t("usaha.difference"))}</span><span class="v num ${p.closing.difference === 0 ? "amount-pos" : ""}">${fmtMoney(p.closing.difference)}</span></div>
        </div>
        <p class="field-hint">${icon("checkCircle")}<span>${esc(t("usaha.closingNote", { note: p.closing.note || "-" }))}</span></p>
      ` : `
        <div class="statement">
          <div class="kv"><span class="k">${esc(t("usaha.openingCash"))}</span><span class="v num">${fmtMoney(p.opening_cash)}</span></div>
          <div class="kv"><span class="k">${esc(t("usaha.cashSales"))}</span><span class="v num amount-pos">+ ${fmtMoney(p.cash_sales)}</span></div>
          <div class="kv"><span class="k">${esc(t("usaha.cashExpenses"))}</span><span class="v num amount-neg">− ${fmtMoney(p.cash_expenses)}</span></div>
          <div class="kv total"><span class="k">${esc(t("usaha.expectedLabel"))}</span><span class="v num">${fmtMoney(p.expected_cash)}</span></div>
        </div>
        <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("usaha.closingHint"))}</span></p>
        <form id="closingForm" class="stack">
          <label>${esc(t("usaha.countedInput"))} <input id="cCounted" class="money-input" type="number" min="0" inputmode="numeric" placeholder="0" required></label>
          <label>${esc(t("usaha.noteInput"))} <input id="cNote" maxlength="300" placeholder="${esc(t("usaha.notePlaceholder"))}"></label>
          <button class="btn primary block lg" type="submit">${icon("check")} ${esc(t("usaha.closeBtn"))}</button>
        </form>
      `}
    </div>
    <div class="card">
      <div class="card-head"><h3>${esc(t("usaha.historyTitle"))}</h3><span class="sec-hint">${esc(t("usaha.historyCount", { count: S.closings.length }))}</span></div>
      ${S.closings.length ? S.closings.map((c) => `
        <div class="list-row">
          <span class="avatar sm ${c.difference === 0 ? "" : "amber"}">${icon("calendar")}</span>
          <div class="list-main">
            <div class="list-title">${esc(fmtDate(c.business_date))}</div>
            <div class="list-sub num">${esc(t("usaha.historySub", { expected: fmtMoney(c.expected_cash), difference: fmtMoney(c.difference) }))}${c.note ? ` · ${esc(c.note)}` : ""}</div>
          </div>
          <div class="list-side"><div class="list-title num">${fmtMoney(c.counted_cash)}</div><div class="tiny">${esc(t("usaha.inDrawer"))}</div></div>
        </div>`).join("") : emptyState("calendar", t("usaha.historyEmptyTitle"), t("usaha.historyEmptyText"))}
    </div>
    </div>
    <div class="usaha-side">
    <button class="card link-card" type="button" data-settings-go="business">
      <span class="avatar">${icon("gear")}</span>
      <span class="link-card-main"><span class="list-title">${esc(t("usaha.settingsLink"))}</span><span class="list-sub">${esc(t("usaha.settingsLinkText"))}</span></span>
      ${icon("chevronRight")}
    </button>
    ${isOwner ? `
    <div class="card">
      <div class="card-head"><h3>${icon("users")} ${esc(t("usaha.staffTitle"))}</h3><span class="sec-hint">${esc(t("usaha.staffCount", { count: S.members.length }))}</span></div>
      ${S.members.map((m) => `
        <div class="list-row">
          <span class="avatar sm ${m.role === "owner" ? "" : "gray"}">${esc(initials(m.name))}</span>
          <div class="list-main">
            <div class="list-title">${esc(m.name)}</div>
            <div class="list-sub num">${esc(m.phone)}</div>
          </div>
          <span class="badge ${m.role === "owner" ? "ok" : "muted"}">${esc(roleLabel(m.role))}</span>
        </div>`).join("")}
      <p class="field-hint" style="margin-top:10px">${icon("info")}<span>${esc(t("usaha.staffHint"))}</span></p>
      <details class="disclosure">
        <summary>${esc(t("usaha.addCashier"))}</summary>
        <form id="memberForm" class="stack">
          <div class="grid2">
            <label>${esc(t("usaha.cashierName"))} <input id="mName" required maxlength="80"></label>
            <label>${esc(t("usaha.phone"))} <input id="mPhone" inputmode="tel" placeholder="${esc(t("usaha.phonePlaceholder"))}" required></label>
          </div>
          <label>${esc(t("usaha.cashierPin"))} <input id="mPin" type="password" inputmode="numeric" maxlength="6" required></label>
          <button class="btn soft" type="submit">${icon("plus")} ${esc(t("usaha.addBtn"))}</button>
        </form>
      </details>
    </div>` : ""}
    <button class="card link-card" type="button" data-settings-go="security">
      <span class="avatar">${icon("shield")}</span>
      <span class="link-card-main"><span class="list-title">${esc(t("usaha.securityLink"))}</span><span class="list-sub">${esc(t("usaha.securityLinkText"))}</span></span>
      ${icon("chevronRight")}
    </button>
    <button class="btn danger block" id="logoutBtn2" type="button">${icon("logout")} ${esc(t("usaha.logout"))}</button>
    </div>
    </div>`;

  on("closingForm", "submit", async (e) => {
    e.preventDefault();
    try {
      const res = await api("POST", "/v1/closings", { business_date: p.business_date, counted_cash: numVal("cCounted"), note: $("cNote").value.trim() || undefined });
      const diff = res.closing.difference;
      const msg = diff === 0
        ? t("usaha.closeToastOk")
        : t("usaha.closeToastDiff", { diff: fmtMoney(diff) }) + (res.closing.within_tolerance ? t("usaha.closeToastTolerance") : t("usaha.closeToastOver"));
      toast(msg);
      await enterUsaha();
    } catch (err) {
      toast(err.message);
    }
  });
  each("[data-settings-go]", "click", (e, el) => {
    S.settingsSection = el.dataset.settingsGo;
    go("settings");
  });
  on("memberForm", "submit", async (e) => {
    e.preventDefault();
    try {
      await api("POST", "/v1/business/members", { name: $("mName").value.trim(), phone: $("mPhone").value.trim(), pin: $("mPin").value, role: "cashier" });
      toast(t("usaha.addedToast"));
      await enterUsaha();
    } catch (err) {
      toast(err.message);
    }
  });
  on("logoutBtn2", "click", () => {
    if (window.confirm(t("security.logoutConfirm"))) logout();
  });
}
