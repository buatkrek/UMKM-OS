// Frontend entry: bootstrap, routing, and preference syncing.
import { S, $, view, resetSessionState } from "./state.js";
import { t, getLanguage } from "./i18n/index.js";
import { api, clearSession, onUnauthorized } from "./services/api.js";
import { loadMe } from "./services/session.js";
import { initPreferences, onPreferencesChange, getPreferences } from "./services/preferences.js";
import { applyStaticText, showChrome, setActiveNav, toggleMenu, closeMenu, renderProfileMenu, refreshChrome } from "./shell.js";
import { setNavigator } from "./navigation.js";
import { renderAuth } from "./pages/auth.js";
import { renderOnboarding } from "./pages/onboarding.js";
import { renderHome } from "./pages/home.js";
import { enterCatat } from "./pages/catat.js";
import { enterProduk } from "./pages/produk.js";
import { enterLaporan } from "./pages/laporan.js";
import { enterUsaha } from "./pages/usaha.js";
import { enterSettings, renderSettings } from "./pages/settings.js";
import { enterAnalytics } from "./pages/analytics.js";

let ready = false;
// Pages that use the full desktop width. Data-entry and settings stay in a narrower reading column.
const WIDE_VIEWS = new Set(["home", "produk", "laporan", "analytics", "usaha"]);

function renderView() {
  view().className = `view${WIDE_VIEWS.has(S.view) ? " wide" : ""}`;
  showChrome(true);
  if (S.view === "home") return renderHome();
  if (S.view === "catat") return enterCatat();
  if (S.view === "produk") return enterProduk();
  if (S.view === "laporan") return enterLaporan();
  if (S.view === "analytics") return enterAnalytics();
  if (S.view === "usaha") return enterUsaha();
  if (S.view === "settings") return enterSettings();
  if (S.view === "onboarding") return renderOnboarding();
  return renderHome();
}

function go(name) {
  if (name === "laporan" && S.me && S.me.role !== "owner") {
    S.laporanTab = "summary";
  }
  closeMenu();
  if (name === "laporan") {
    S.view = "laporan";
    setActiveNav("laporan");
  } else if (name === "settings") {
    S.view = "settings";
    setActiveNav("usaha");
  } else {
    S.view = name;
    setActiveNav(name);
  }
  renderView();
}

async function logout() {
  try {
    await api("POST", "/v1/auth/logout");
  } catch {
    /* the session may already be gone */
  }
  clearSession();
  resetSessionState();
  closeMenu();
  renderAuth();
}

async function start() {
  initPreferences();
  setNavigator({ go, logout });
  onUnauthorized(() => {
    closeMenu();
    resetSessionState();
    renderAuth();
  });

  const profileBtn = $("profileBtn");
  if (profileBtn) profileBtn.addEventListener("click", () => toggleMenu());
  const backdrop = $("menuBackdrop");
  if (backdrop) backdrop.addEventListener("click", () => closeMenu());
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeMenu();
  });
  document.querySelectorAll(".nav-btn").forEach((b) => b.addEventListener("click", () => go(b.dataset.nav)));

  onPreferencesChange(() => {
    applyStaticText();
    refreshChrome();
    if (!ready) return;
    if (S.menuOpen) renderProfileMenu();
    if (!S.token) return renderAuth();
    if (!S.me) return;
    if (S.view === "settings" && S.settings && S.profile) return renderSettings();
    if (S.view === "onboarding") return renderOnboarding();
    renderView();
  });

  applyStaticText();
  if (S.token) {
    try {
      await loadMe();
      if (!S.me.business) {
        ready = true;
        S.view = "onboarding";
        return renderOnboarding();
      }
      S.analytics.date = S.me.today;
      S.analytics.period = getPreferences().default_period || "month";
      ready = true;
      return go("home");
    } catch {
      clearSession();
    }
  }
  ready = true;
  renderAuth();
}

start();
