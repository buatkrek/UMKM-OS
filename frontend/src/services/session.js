import { S } from "../state.js";
import { api } from "./api.js";
import { applyPreferences, setCurrency } from "./preferences.js";

// Load the signed-in user, business, role, and server-side preferences.
export async function loadMe() {
  const me = await api("GET", "/v1/auth/me");
  S.me = me;
  if (me.preferences) {
    applyPreferences({ ...me.preferences, currency: me.business ? me.business.currency || "IDR" : "IDR" });
  } else if (me.business) {
    setCurrency(me.business.currency || "IDR");
  }
  return me;
}
