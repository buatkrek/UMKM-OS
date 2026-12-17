// Settings: profile, appearance (light/dark/system), language (id/en), business preferences,
// and security (PIN change, sessions, logout).
import { S, $, view } from "../state.js";
import { t, getLanguage, fmtDate, fmtDateTime, fmtMoney, fmtNumber, fmtPct } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import {
  esc, on, each, pageHead, loadingView, errorView, toast, initials, roleLabel,
} from "../components/ui.js";
import { api } from "../services/api.js";
import { loadMe } from "../services/session.js";
import { applyPreferences, getPreferences, resolvedTheme } from "../services/preferences.js";
import { setActiveNav, refreshChrome } from "../shell.js";
import { logout } from "../navigation.js";

const SECTIONS = [
  ["profile", "user"],
  ["appearance", "palette"],
  ["language", "globe"],
  ["business", "building"],
  ["security", "shield"],
];
const THEME_OPTIONS = [
  ["light", "sun"],
  ["dark", "moon"],
  ["system", "monitor"],
];
const AVATARS = ["brand", "amber", "blue", "rose", "violet", "slate"];

let pinNotice = "";

export async function enterSettings() {
  setActiveNav("usaha");
  loadingView();
  try {
    const [settings, profile, sessions, googleStatus] = await Promise.all([
      api("GET", "/v1/settings"),
      api("GET", "/v1/profile"),
      api("GET", "/v1/auth/sessions"),
      api("GET", "/v1/auth/google/status").catch(() => null),
    ]);
    S.settings = settings;
    S.profile = profile;
    S.sessions = sessions.sessions;
    S.googleStatus = googleStatus;
    renderSettings();
  } catch (err) {
    errorView(err, enterSettings);
  }
}

function sectionNav() {
  return `<div class="seg seg-scroll" role="tablist" aria-label="${esc(t("settings.navLabel"))}">
    ${SECTIONS.map(([key, ic]) => `<button type="button" role="tab" aria-selected="${S.settingsSection === key}" class="seg-btn ${S.settingsSection === key ? "active" : ""}" data-ssection="${key}">${icon(ic)}<span>${esc(t(`settings.section.${key}`))}</span></button>`).join("")}
  </div>`;
}

function radioCard(name, value, checked, iconName, title, desc) {
  return `<label class="radio-card">
    <input type="radio" name="${name}" value="${value}" ${checked ? "checked" : ""}>
    <span class="radio-main">
      <span class="radio-ic">${icon(iconName)}</span>
      <span class="radio-text"><span class="radio-title">${esc(title)}</span><span class="radio-desc">${esc(desc)}</span></span>
      <span class="radio-dot" aria-hidden="true"></span>
    </span>
  </label>`;
}

function profileSection() {
  const p = S.profile;
  const u = p.user;
  const acc = p.account;
  const biz = p.business;
  return `<div class="card">
      <div class="card-head"><h3>${icon("user")} ${esc(t("profile.title"))}</h3></div>
      <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("profile.sub"))}</span></p>
      <form id="profileForm" class="stack">
        <label>${esc(t("profile.displayName"))} <input id="pName" value="${esc(u.name)}" required minlength="2" maxlength="80"></label>
        <label>${esc(t("profile.phone"))}
          <input id="pPhone" value="${esc(u.phone)}" disabled aria-describedby="phoneHint">
        </label>
        <p class="field-hint" id="phoneHint">${icon("info")}<span>${esc(t("profile.phoneHint"))}</span></p>
        <label>${esc(t("profile.email"))}
          <input id="pEmail" type="email" value="${esc(u.email || "")}" placeholder="${esc(t("profile.emailPlaceholder"))}" maxlength="254" autocomplete="email">
        </label>
        <p class="field-hint">${icon("info")}<span>${esc(t("profile.emailHint"))}</span></p>
        <div>
          <div class="label-text" style="margin-bottom:6px">${esc(t("profile.avatar"))}</div>
          <div class="avatar-picker" role="radiogroup" aria-label="${esc(t("profile.avatar"))}">
            ${AVATARS.map((a) => `<label class="avatar-choice" title="${esc(t(`avatar.${a}`))}">
              <input type="radio" name="pAvatar" value="${a}" ${((u.avatar || "brand") === a) ? "checked" : ""} aria-label="${esc(t("profile.avatarOption", { name: t(`avatar.${a}`) }))}">
              <span class="avatar ${a}">${esc(initials(u.name))}</span>
            </label>`).join("")}
          </div>
          <p class="field-hint" style="margin-top:6px">${icon("info")}<span>${esc(t("profile.avatarHint"))}</span></p>
        </div>
        <button class="btn primary block" type="submit">${icon("check")} ${esc(t("profile.save"))}</button>
      </form>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("shield")} ${esc(t("profile.accountTitle"))}</h3></div>
      <div class="kv"><span class="k">${esc(t("profile.accountRole"))}</span><span class="v">${esc(roleLabel(acc.role))}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.accountId"))}</span><span class="v num tiny">${esc(u.id)}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.accountCreated"))}</span><span class="v num">${esc(fmtDate(u.created_at))}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.accountMemberSince"))}</span><span class="v num">${esc(acc.member_since ? fmtDate(acc.member_since) : "-")}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.accountLastLogin"))}</span><span class="v num">${esc(u.last_login_at ? fmtDateTime(u.last_login_at) : t("profile.never"))}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.accountSessions"))}</span><span class="v num">${fmtNumber(acc.active_sessions)}</span></div>
      ${biz ? `<div class="kv"><span class="k">${esc(t("profile.businessName"))}</span><span class="v">${esc(biz.name)}</span></div>
      <div class="kv"><span class="k">${esc(t("profile.businessCurrency"))}</span><span class="v">${esc(biz.currency || "IDR")}</span></div>` : ""}
    </div>`;
}

function appearanceSection() {
  const prefs = S.settings.preferences;
  const resolved = resolvedTheme();
  const sampleDate = "2026-12-15";
  return `<div class="card">
      <div class="card-head"><h3>${icon("palette")} ${esc(t("appearance.title"))}</h3></div>
      <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("appearance.sub"))}</span></p>
      <div class="label-text" style="margin-bottom:6px">${esc(t("appearance.modeLabel"))}</div>
      <div class="radio-stack" role="radiogroup" aria-label="${esc(t("appearance.modeLabel"))}">
        ${THEME_OPTIONS.map(([mode, ic]) => radioCard("themeMode", mode, prefs.theme === mode, ic, t(`appearance.${mode}`), t(`appearance.${mode}Desc`))).join("")}
      </div>
      <p class="field-hint" style="margin-top:10px">${icon("checkCircle")}<span>${esc(t("appearance.activeNote", { theme: t(`appearance.${resolved}`) }))}</span></p>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("calendar")} ${esc(t("appearance.dateFormat"))}</h3></div>
      <label>${esc(t("appearance.dateFormat"))}
        <select id="setDateFormat">
          ${["DD MMM YYYY", "DD/MM/YYYY", "YYYY-MM-DD"].map((f) => `<option value="${f}" ${prefs.date_format === f ? "selected" : ""}>${esc(t(f === "DD MMM YYYY" ? "dateFormat.dd_mmm_yyyy" : f === "DD/MM/YYYY" ? "dateFormat.dd_mm_yyyy" : "dateFormat.yyyy_mm_dd"))}</option>`).join("")}
        </select>
      </label>
      <label style="margin-top:12px">${esc(t("appearance.numberFormat"))}
        <select id="setNumberFormat">
          <option value="id-ID" ${prefs.number_format === "id-ID" ? "selected" : ""}>${esc(t("numberFormat.id"))}</option>
          <option value="en-US" ${prefs.number_format === "en-US" ? "selected" : ""}>${esc(t("numberFormat.en"))}</option>
        </select>
      </label>
      <p class="field-hint" style="margin-top:10px">${icon("info")}<span>${esc(t("appearance.sample", { date: fmtDate(sampleDate), amount: fmtMoney(1234567) }))}</span></p>
    </div>`;
}

function languageSection() {
  const prefs = S.settings.preferences;
  return `<div class="card">
      <div class="card-head"><h3>${icon("globe")} ${esc(t("language.title"))}</h3></div>
      <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("language.sub"))}</span></p>
      <div class="label-text" style="margin-bottom:6px">${esc(t("language.label"))}</div>
      <div class="radio-stack" role="radiogroup" aria-label="${esc(t("language.label"))}">
        ${radioCard("languageMode", "id", prefs.language === "id", "chat", t("language.id"), t("language.idDesc"))}
        ${radioCard("languageMode", "en", prefs.language === "en", "globe", t("language.en"), t("language.enDesc"))}
      </div>
      <p class="field-hint" style="margin-top:10px">${icon("checkCircle")}<span>${esc(t("language.note"))}</span></p>
    </div>`;
}

function businessSection() {
  const isOwner = S.me.role === "owner";
  const b = S.settings.business;
  const prefs = S.settings.preferences;
  const tzKey = { "Asia/Jakarta": "WIB", "Asia/Makassar": "WITA", "Asia/Jayapura": "WIT" }[b.timezone] || "WIB";
  if (!isOwner) {
    return `<div class="card">
      <div class="card-head"><h3>${icon("building")} ${esc(t("business.title"))}</h3></div>
      <p class="field-hint" style="margin-bottom:10px">${icon("lock")}<span>${esc(t("business.ownerOnly"))}</span></p>
      <div class="kv"><span class="k">${esc(t("business.name"))}</span><span class="v">${esc(b.name)}</span></div>
      <div class="kv"><span class="k">${esc(t("business.timezone"))}</span><span class="v">${esc(b.timezone)}</span></div>
      <div class="kv"><span class="k">${esc(t("business.currency"))}</span><span class="v">${esc(b.currency || "IDR")}</span></div>
    </div>`;
  }
  return `<div class="card">
      <div class="card-head"><h3>${icon("building")} ${esc(t("business.title"))}</h3></div>
      <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("business.sub"))}</span></p>
      <form id="businessForm" class="stack">
        <label>${esc(t("business.name"))} <input id="sName" value="${esc(b.name)}" required minlength="2" maxlength="100"></label>
        <div class="grid2">
          <label>${esc(t("business.phone"))} <input id="sPhone" inputmode="tel" maxlength="20" value="${esc(b.phone || "")}"></label>
          <label>${esc(t("business.timezone"))}
            <select id="sTz">${["WIB", "WITA", "WIT"].map((z) => `<option value="${z}" ${z === tzKey ? "selected" : ""}>${esc(t(`business.tz${z.charAt(0)}${z.slice(1).toLowerCase()}`))}</option>`).join("")}</select>
          </label>
        </div>
        <p class="field-hint">${icon("info")}<span>${esc(t("business.timezoneHint"))}</span></p>
        <label>${esc(t("business.address"))} <input id="sAddress" maxlength="200" value="${esc(b.address || "")}"></label>
        <div class="grid2">
          <label>${esc(t("business.dayStart"))} <input id="sDayStart" type="number" min="0" max="12" inputmode="numeric" value="${b.day_start_hour}"></label>
          <label>${esc(t("business.tolerance"))} <input id="sTol" type="number" min="0" inputmode="numeric" value="${b.cash_tolerance}"></label>
        </div>
        <p class="field-hint">${icon("info")}<span>${esc(t("business.dayStartHint"))}</span></p>
        <div class="grid2">
          <label>${esc(t("business.currency"))}
            <input id="sCurrency" value="${esc(b.currency || "IDR")}" disabled>
          </label>
          <label>${esc(t("business.defaultPeriod"))}
            <select id="sDefaultPeriod">
              ${["day", "week", "month", "quarter", "year"].map((p) => `<option value="${p}" ${prefs.default_period === p ? "selected" : ""}>${esc(t(`analytics.period.${p}`))}</option>`).join("")}
            </select>
          </label>
        </div>
        <p class="field-hint">${icon("info")}<span>${esc(t("business.currencyHint"))} ${esc(t("business.defaultPeriodHint"))}</span></p>
        <button class="btn primary block" type="submit">${icon("check")} ${esc(t("business.save"))}</button>
      </form>
    </div>`;
}

// Google account card: hidden when Google sign-in is not configured and nothing is linked.
function googleCard() {
  const g = S.googleStatus;
  if (!g || (!g.enabled && !g.linked)) return "";
  const status = g.linked
    ? `<div class="kv"><span class="k">${esc(t("google.linkedAs"))}</span><span class="v">${esc(g.google_email || "-")}</span></div>
       <p class="field-hint" style="margin-bottom:10px">${icon("info")}<span>${esc(t(g.can_unlink ? "google.linkedText" : "google.onlyGoogleText"))}</span></p>
       ${g.can_unlink ? `<button class="btn soft block" id="googleUnlink" type="button">${esc(t("google.unlink"))}</button>` : ""}`
    : `<p class="field-hint" style="margin-bottom:10px">${icon("info")}<span>${esc(t("google.linkText"))}</span></p>
       <button class="btn soft block" id="googleLink" type="button">${esc(t("google.link"))}</button>`;
  return `<div class="card">
      <div class="card-head"><h3>${icon("shield")} ${esc(t("google.cardTitle"))}</h3>${g.linked ? `<span class="badge ok">${esc(t("google.linkedBadge"))}</span>` : `<span class="badge muted">${esc(t("google.notLinkedBadge"))}</span>`}</div>
      ${status}
    </div>`;
}

function securitySection() {
  return `${googleCard()}<div class="card">
      <div class="card-head"><h3>${icon("lock")} ${esc(t("security.changePin"))}</h3></div>
      <p class="field-hint" style="margin-bottom:12px">${icon("info")}<span>${esc(t("security.changePinDesc"))}</span></p>
      <form id="pinForm" class="stack">
        <label>${esc(t("security.oldPin"))} <input id="oldPin" type="password" inputmode="numeric" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="current-password" required></label>
        <div class="grid2">
          <label>${esc(t("security.newPin"))} <input id="newPin" type="password" inputmode="numeric" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="new-password" required></label>
          <label>${esc(t("security.confirmPin"))} <input id="confirmPin" type="password" inputmode="numeric" pattern="[0-9]*" minlength="4" maxlength="6" autocomplete="new-password" required></label>
        </div>
        ${pinNotice ? `<p class="inline-warn">${icon("alert")}<span>${esc(pinNotice)}</span></p>` : ""}
        <button class="btn soft" type="submit">${icon("lock")} ${esc(t("security.changePinBtn"))}</button>
      </form>
      <div class="divider"></div>
      <div class="card-head"><h3>${icon("shield")} ${esc(t("security.pinInfoTitle"))}</h3></div>
      <p class="field-hint">${icon("info")}<span>${esc(t("security.pinInfoText"))}</span></p>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("monitor")} ${esc(t("security.sessions"))}</h3><span class="sec-hint">${esc(t("security.sessionsDesc"))}</span></div>
      ${S.sessions.slice(0, 8).map((s) => `<div class="list-row">
        <span class="avatar sm ${s.active ? (s.current ? "" : "blue") : "gray"}">${icon(s.current ? "checkCircle" : "monitor")}</span>
        <div class="list-main">
          <div class="list-title">${esc(t("security.sessionCreated", { date: fmtDateTime(s.created_at) }))} ${s.current ? `<span class="badge ok">${esc(t("security.sessionCurrent"))}</span>` : ""}</div>
          <div class="list-sub num">${esc(t("security.sessionExpires", { date: fmtDateTime(s.expires_at) }))}</div>
        </div>
        <span class="badge ${s.active ? "ok" : "muted"}">${esc(t(s.active ? "security.sessionActive" : "security.sessionRevoked"))}</span>
      </div>`).join("")}
      <button class="btn soft block" id="revokeOthers" type="button" style="margin-top:10px">${icon("logout")} ${esc(t("security.revokeOthers"))}</button>
    </div>
    <div class="card">
      <div class="card-head"><h3>${icon("logout")} ${esc(t("security.logout"))}</h3></div>
      <p class="field-hint" style="margin-bottom:10px">${icon("info")}<span>${esc(t("security.logoutDesc"))}</span></p>
      <button class="btn danger block" id="logoutBtn3" type="button">${icon("logout")} ${esc(t("security.logout"))}</button>
    </div>`;
}

export function renderSettings() {
  if (!S.settings || !S.profile) return;
  const section = S.settingsSection;
  const map = {
    profile: profileSection,
    appearance: appearanceSection,
    language: languageSection,
    business: businessSection,
    security: securitySection,
  };
  view().innerHTML = `
    ${pageHead(t("settings.title"), t("settings.sub"))}
    ${sectionNav()}
    ${(map[section] || profileSection)()}`;
  bindSettings();
}

async function savePreferences(patch, { apply = true, rerender = true } = {}) {
  if (patch.default_period) {
    // Apply the new default period to the analytics screen right away.
    S.analytics.period = patch.default_period;
    S.analytics.showAllDays = false;
    S.analyticsReport = null;
  }
  if (apply) applyPreferences({ ...getPreferences(), ...patch });
  try {
    S.settings = await api("PATCH", "/v1/settings", patch);
    if (S.me) S.me.preferences = S.settings.preferences;
    if (rerender) renderSettings();
    return true;
  } catch (err) {
    toast(err.message);
    if (apply) applyPreferences({ ...getPreferences(), ...S.settings.preferences });
    renderSettings();
    return false;
  }
}

function bindSettings() {
  each("[data-ssection]", "click", (e, el) => {
    S.settingsSection = el.dataset.ssection;
    pinNotice = "";
    renderSettings();
  });

  on("profileForm", "submit", async (e) => {
    e.preventDefault();
    const avatarEl = document.querySelector('input[name="pAvatar"]:checked');
    try {
      const res = await api("PATCH", "/v1/profile", {
        name: $("pName").value.trim(),
        email: $("pEmail").value.trim(),
        avatar: avatarEl ? avatarEl.value : "brand",
      });
      S.profile = res;
      await loadMe();
      refreshChrome();
      toast(t("profile.savedToast"));
      renderSettings();
    } catch (err) {
      toast(err.message);
    }
  });

  // Live initials preview while the display name is edited.
  on("pName", "input", (e) => {
    const text = initials(e.target.value || "?");
    document.querySelectorAll(".avatar-choice .avatar").forEach((el) => {
      el.textContent = text;
    });
  });

  each('input[name="themeMode"]', "change", (e, el) => {
    savePreferences({ theme: el.value });
  });

  on("setDateFormat", "change", (e) => {
    savePreferences({ date_format: e.target.value });
  });
  on("setNumberFormat", "change", (e) => {
    savePreferences({ number_format: e.target.value });
  });

  each('input[name="languageMode"]', "change", (e, el) => {
    savePreferences({ language: el.value });
  });

  on("businessForm", "submit", async (e) => {
    e.preventDefault();
    try {
      const period = $("sDefaultPeriod").value;
      await api("PATCH", "/v1/business", {
        name: $("sName").value.trim(),
        phone: $("sPhone").value.trim(),
        address: $("sAddress").value.trim(),
        timezone: $("sTz").value,
        day_start_hour: Number($("sDayStart").value || 0),
        cash_tolerance: Number($("sTol").value || 0),
        currency: $("sCurrency").value || "IDR",
      });
      if (S.settings && S.settings.preferences.default_period !== period) {
        applyPreferences({ ...getPreferences(), default_period: period });
        await api("PATCH", "/v1/settings", { default_period: period });
        S.analytics.period = period;
        S.analytics.showAllDays = false;
      }
      await loadMe();
      // A timezone or day-start change can move "today", so refresh derived dates.
      S.analytics.date = S.me.today;
      S.analyticsReport = null;
      refreshChrome();
      S.settings = await api("GET", "/v1/settings");
      toast(t("business.savedToast"));
      renderSettings();
    } catch (err) {
      toast(err.message);
    }
  });

  on("pinForm", "submit", async (e) => {
    e.preventDefault();
    pinNotice = "";
    const oldPin = $("oldPin").value;
    const newPin = $("newPin").value;
    const confirmPin = $("confirmPin").value;
    if (newPin !== confirmPin) {
      pinNotice = t("security.pinMismatch");
      renderSettings();
      return;
    }
    if (!window.confirm(t("security.changePinConfirm"))) return;
    try {
      const res = await api("POST", "/v1/auth/change-pin", { old_pin: oldPin, new_pin: newPin });
      S.sessions = (await api("GET", "/v1/auth/sessions")).sessions;
      pinNotice = "";
      toast(t("security.pinChangedToast"));
      renderSettings();
      void res;
    } catch (err) {
      pinNotice = err.message;
      renderSettings();
    }
  });

  on("revokeOthers", "click", async () => {
    if (!window.confirm(t("security.revokeConfirm"))) return;
    try {
      const res = await api("POST", "/v1/auth/sessions/revoke-others");
      S.sessions = (await api("GET", "/v1/auth/sessions")).sessions;
      toast(res.revoked > 0 ? t("security.revokedToast", { count: res.revoked }) : t("security.revokedNone"));
      renderSettings();
    } catch (err) {
      toast(err.message);
    }
  });

  on("logoutBtn3", "click", () => {
    if (window.confirm(t("security.logoutConfirm"))) logout();
  });
  on("googleLink", "click", async () => {
    try {
      const res = await api("POST", "/v1/auth/google/link/start", {});
      if (res && res.url) window.location.href = res.url;
      else toast(t("google.linkFailed"));
    } catch (err) {
      toast(err.message);
    }
  });
  on("googleUnlink", "click", async () => {
    if (!window.confirm(t("google.unlinkConfirm"))) return;
    try {
      await api("POST", "/v1/auth/google/unlink", {});
      S.googleStatus = await api("GET", "/v1/auth/google/status").catch(() => S.googleStatus);
      await loadMe();
      toast(t("google.unlinkedToast"));
      renderSettings();
    } catch (err) {
      toast(err.message);
    }
  });
}
