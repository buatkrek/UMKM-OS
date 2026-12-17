// Login and registration (phone + PIN), with a quick language/theme toggle before login.
import { S, $, view } from "../state.js";
import { t, getLanguage } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import { esc, on, toast } from "../components/ui.js";
import { api, setSession } from "../services/api.js";
import { loadMe } from "../services/session.js";
import { applyPreferences, getPreferences, resolvedTheme } from "../services/preferences.js";
import { showChrome } from "../shell.js";
import { go } from "../navigation.js";

export function renderAuth() {
  showChrome(false);
  document.title = t("app.name");
  const isReg = S.authMode === "register";
  const langTarget = getLanguage() === "id" ? "en" : "id";
  const targetLangLabel = t(langTarget === "en" ? "language.en" : "language.id");
  const resolved = resolvedTheme();
  view().className = "view narrow";
  view().innerHTML = `
    <section class="auth-screen">
      <div class="auth-tools">
        <button class="chip-btn" type="button" id="authLang" aria-label="${esc(t("auth.langAria"))}">${icon("globe")}<span>${esc(targetLangLabel)}</span></button>
        <button class="chip-btn" type="button" id="authTheme" aria-label="${esc(t("auth.themeAria"))}">${icon(resolved === "dark" ? "sun" : "moon")}<span>${esc(t(resolved === "dark" ? "appearance.light" : "appearance.dark"))}</span></button>
      </div>
      <div class="auth-brand">
        <span class="brand-logo" aria-hidden="true">${icon("brand")}</span>
        <h1>${esc(t("app.name"))}</h1>
        <p class="auth-tagline">${esc(t("auth.tagline"))}</p>
      </div>
      <div class="card auth-card">
        <div class="seg" role="tablist" aria-label="${esc(t("auth.tabsLabel"))}">
          <button type="button" role="tab" aria-selected="${!isReg}" class="seg-btn ${!isReg ? "active" : ""}" id="tabLogin">${esc(t("auth.loginTab"))}</button>
          <button type="button" role="tab" aria-selected="${isReg}" class="seg-btn ${isReg ? "active" : ""}" id="tabRegister">${esc(t("auth.registerTab"))}</button>
        </div>
        <form id="authForm" class="stack">
          <label>${esc(t("auth.phone"))}
            <input id="fPhone" inputmode="tel" autocomplete="tel" placeholder="${esc(t("auth.phonePlaceholder"))}" required>
          </label>
          ${isReg ? `<label>${esc(t("auth.name"))}
            <input id="fName" autocomplete="name" placeholder="${esc(t("auth.namePlaceholder"))}" required>
          </label>` : ""}
          <label>${esc(t("auth.pin"))}
            <input id="fPin" type="password" inputmode="numeric" autocomplete="${isReg ? "new-password" : "current-password"}" maxlength="6" placeholder="${esc(t("auth.pinPlaceholder"))}" required>
          </label>
          <button class="btn primary block lg" type="submit">${esc(isReg ? t("auth.registerBtn") : t("auth.loginBtn"))}</button>
        </form>
      </div>
      <p class="auth-note">${icon("shield")}<span>${esc(t("auth.note"))}</span></p>
    </section>`;

  on("authLang", "click", () => {
    applyPreferences({ ...getPreferences(), language: langTarget });
  });
  on("authTheme", "click", () => {
    applyPreferences({ ...getPreferences(), theme: resolvedTheme() === "dark" ? "light" : "dark" });
  });
  on("tabLogin", "click", () => { S.authMode = "login"; renderAuth(); });
  on("tabRegister", "click", () => { S.authMode = "register"; renderAuth(); });
  on("authForm", "submit", async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button[type="submit"]');
    const label = isReg ? t("auth.registerBtn") : t("auth.loginBtn");
    try {
      if (btn) { btn.disabled = true; btn.textContent = t("common.processing"); }
      const phone = $("fPhone").value.trim();
      const pin = $("fPin").value.trim();
      if (isReg) {
        await api("POST", "/v1/auth/register", { phone, name: $("fName").value.trim(), pin });
      }
      const res = await api("POST", "/v1/auth/login", { phone, pin });
      setSession(res.token);
      await loadMe();
      go(S.me.business ? "home" : "onboarding");
    } catch (err) {
      toast(err.message);
      if (btn) { btn.disabled = false; btn.textContent = label; }
    }
  });
}
