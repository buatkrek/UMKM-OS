// App chrome: top bar, profile menu, bottom navigation.
import { S, $ } from "./state.js";
import { t, fmtDate } from "./i18n/index.js";
import { icon } from "./components/icons.js";
import { esc, initials, each } from "./components/ui.js";
import { go, logout } from "./navigation.js";

export function applyStaticText() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  const nav = $("bottomnav");
  if (nav) nav.setAttribute("aria-label", t("nav.mainLabel"));
  const btn = $("profileBtn");
  if (btn) btn.setAttribute("aria-label", t("topbar.menuAria"));
  document.title = S.me && S.me.business ? `${t("app.name")} — ${S.me.business.name}` : t("app.name");
}

function paintChrome() {
  if (!S.me) return;
  $("bizName").textContent = S.me.business ? S.me.business.name : t("app.name");
  $("bizMeta").textContent = `${t(`role.${S.me.role}`)} · ${fmtDate(S.me.today)}`;
  const demoBadge = $("demoBadge");
  if (demoBadge) demoBadge.classList.toggle("hidden", !(S.me.business && S.me.business.is_demo));
  const av = $("profileAvatar");
  if (av) {
    av.textContent = initials(S.me.user ? S.me.user.name : "");
    av.className = `avatar sm ${(S.me.user && S.me.user.avatar) || "brand"}`;
  }
}

// Re-paints the top bar after profile or business changes (name, avatar, date).
export function refreshChrome() {
  if (!S.me) return;
  paintChrome();
  document.title = S.me.business ? `${t("app.name")} — ${S.me.business.name}` : t("app.name");
}

export function showChrome(show) {
  $("topbar").classList.toggle("hidden", !show);
  $("bottomnav").classList.toggle("hidden", !show);
  if (!show) closeMenu();
  if (show) {
    paintChrome();
    applyStaticText();
  }
}

export function setActiveNav(name) {
  document.querySelectorAll(".nav-btn").forEach((b) => {
    const active = b.dataset.nav === name;
    b.classList.toggle("active", active);
    if (active) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  });
}

export function closeMenu() {
  S.menuOpen = false;
  const panel = $("profileMenu");
  const backdrop = $("menuBackdrop");
  const btn = $("profileBtn");
  if (panel) panel.classList.add("hidden");
  if (backdrop) backdrop.classList.add("hidden");
  if (btn) btn.setAttribute("aria-expanded", "false");
}

export function renderProfileMenu() {
  const panel = $("profileMenu");
  if (!panel || !S.me) return;
  const user = S.me.user || {};
  const items = [
    ["profile", "user", t("menu.profile")],
    ["settings", "gear", t("menu.settings")],
    ["appearance", "palette", t("menu.appearance")],
    ["language", "globe", t("menu.language")],
    ["business", "building", t("menu.business")],
    ["security", "shield", t("menu.security")],
  ];
  panel.setAttribute("aria-label", t("menu.title"));
  panel.innerHTML = `<div class="menu-head">
      <span class="avatar ${esc(user.avatar || "brand")}">${esc(initials(user.name))}</span>
      <div class="menu-head-main">
        <div class="menu-name">${esc(user.name || "")}</div>
        <div class="menu-sub num">${esc(user.phone || "")} · ${esc(t(`role.${S.me.role}`))}</div>
      </div>
    </div>
    <div class="menu-list">
      ${items.map(([key, ic, label]) => `<button type="button" role="menuitem" class="menu-item" data-menu="${key}">${icon(ic)}<span>${esc(label)}</span>${icon("chevronRight", "menu-chevron")}</button>`).join("")}
    </div>
    <button type="button" role="menuitem" class="menu-item danger" data-menu="logout">${icon("logout")}<span>${esc(t("menu.logout"))}</span></button>`;
  each("[data-menu]", "click", (e, el) => {
    const key = el.dataset.menu;
    closeMenu();
    if (key === "logout") {
      if (window.confirm(t("menu.logoutConfirm"))) logout();
      return;
    }
    S.settingsSection = key;
    go("settings");
  });
}

export function toggleMenu(force) {
  S.menuOpen = force !== undefined ? force : !S.menuOpen;
  const panel = $("profileMenu");
  const backdrop = $("menuBackdrop");
  const btn = $("profileBtn");
  if (!panel || !backdrop || !btn) return;
  panel.classList.toggle("hidden", !S.menuOpen);
  backdrop.classList.toggle("hidden", !S.menuOpen);
  btn.setAttribute("aria-expanded", String(S.menuOpen));
  if (S.menuOpen) renderProfileMenu();
}
