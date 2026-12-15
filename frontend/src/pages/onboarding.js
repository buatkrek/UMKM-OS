// First-run business setup.
import { $, view } from "../state.js";
import { t } from "../i18n/index.js";
import { icon } from "../components/icons.js";
import { esc, numVal, on, pageHead, toast } from "../components/ui.js";
import { api } from "../services/api.js";
import { loadMe } from "../services/session.js";
import { showChrome, applyStaticText } from "../shell.js";
import { go } from "../navigation.js";

export function renderOnboarding() {
  showChrome(false);
  document.title = t("app.name");
  view().className = "view narrow";
  view().innerHTML = `
    ${pageHead(t("onboarding.title"), t("onboarding.sub"))}
    <form id="bizForm" class="card stack">
      <label>${esc(t("onboarding.businessName"))} <input id="bName" placeholder="${esc(t("onboarding.businessNamePlaceholder"))}" required maxlength="100"></label>
      <label>${esc(t("onboarding.sector"))}
        <select id="bSector"><option value="kuliner">${esc(t("onboarding.sectorCulinary"))}</option></select>
      </label>
      <label>${esc(t("onboarding.timezone"))}
        <select id="bTz">
          <option value="WIB">${esc(t("onboarding.tzWib"))}</option>
          <option value="WITA">${esc(t("onboarding.tzWita"))}</option>
          <option value="WIT">${esc(t("onboarding.tzWit"))}</option>
        </select>
      </label>
      <label>${esc(t("onboarding.dayStart"))}
        <input id="bDayStart" type="number" min="0" max="12" value="0" inputmode="numeric">
      </label>
      <p class="field-hint">${icon("info")}<span>${esc(t("onboarding.dayStartHint"))}</span></p>
      <label>${esc(t("onboarding.address"))} <input id="bAddress" placeholder="${esc(t("onboarding.addressPlaceholder"))}" maxlength="200"></label>
      <button class="btn primary block lg" type="submit">${esc(t("onboarding.submit"))}</button>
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
      applyStaticText();
      toast(t("onboarding.doneToast"));
      go("home");
    } catch (err) {
      toast(err.message);
    }
  });
}

