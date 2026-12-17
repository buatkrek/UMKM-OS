// Login and registration (phone + PIN), optional Google sign-in, and Try Demo,
// with a quick language/theme toggle before login.
import { S, $, view, resetSessionState } from "../state.js";
import { t, getLanguage } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import { esc, on, toast } from "../components/ui.js";
import { api, setSession } from "../services/api.js";
import { loadMe } from "../services/session.js";
import { applyPreferences, getPreferences, resolvedTheme } from "../services/preferences.js";
import { showChrome } from "../shell.js";
import { go } from "../navigation.js";

// Official Google "G" mark colours (https://developers.google.com/identity/branding-guidelines).
const GOOGLE_G = `<svg class="google-mark" viewBox="0 0 48 48" width="18" height="18" aria-hidden="true" focusable="false"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.9 2.4 30.4 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.1C12.5 13.4 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C1 16.5 0 20.1 0 24s1 7.5 2.7 10.8l7.9-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-3.9-13.4-9.8l-7.9 6.1C6.6 42.6 14.6 48 24 48z"/></svg>`;

let configLoading = false;

// Loads the public auth options once. When the config arrives, the auth screen is re-rendered
// so Google / Try Demo buttons appear only if the server actually supports them.
function loadAuthConfig() {
  if (S.authConfig || configLoading) return;
  configLoading = true;
  api("GET", "/v1/auth/config")
    .then((cfg) => {
      S.authConfig = { google_enabled: Boolean(cfg && cfg.google_enabled), demo_enabled: Boolean(cfg && cfg.demo_enabled) };
      if (!S.token && $("authForm")) renderAuth();
    })
    .catch(() => {
      S.authConfig = { google_enabled: false, demo_enabled: false };
    })
    .finally(() => {
      configLoading = false;
    });
}

export function renderAuth() {
  showChrome(false);
  document.title = t("app.name");
  const isReg = S.authMode === "register";
  const langTarget = getLanguage() === "id" ? "en" : "id";
  const targetLangLabel = t(langTarget === "en" ? "language.en" : "language.id");
  const resolved = resolvedTheme();
  const cfg = S.authConfig || { google_enabled: false, demo_enabled: false };
  loadAuthConfig();
  const altParts = [];
  if (cfg.google_enabled) {
    altParts.push(`<a class="btn google block lg" id="googleBtn" href="/v1/auth/google/start">${GOOGLE_G}<span>${esc(t("auth.google"))}</span></a>`);
  }
  if (cfg.demo_enabled) {
    altParts.push(`<button class="btn soft block lg" id="demoBtn" type="button">${icon("store")}<span>${esc(t("auth.tryDemo"))}</span></button>`);
  }
  const alt = altParts.length
    ? `<div class="auth-alt">
        <div class="auth-divider"><span>${esc(t("auth.or"))}</span></div>
        ${altParts.join("")}
        ${cfg.demo_enabled ? `<p class="field-hint" style="margin-top:10px">${icon("info")}<span>${esc(t("auth.demoHint"))}</span></p>` : ""}
      </div>`
    : "";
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
        ${alt}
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
  on("demoBtn", "click", async () => {
    const btn = $("demoBtn");
    try {
      if (btn) btn.disabled = true;
      const res = await api("POST", "/v1/auth/demo");
      resetSessionState();
      setSession(res.token);
      await loadMe();
      toast(t("auth.demoWelcome"));
      go(S.me.business ? "home" : "onboarding");
    } catch (err) {
      toast(err.message);
      if (btn) btn.disabled = false;
    }
  });
}
