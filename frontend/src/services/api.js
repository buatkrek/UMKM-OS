import { S } from "../state.js";
import { t } from "../i18n/index.js";

let unauthorizedHandler = null;

export function onUnauthorized(fn) {
  unauthorizedHandler = fn;
}

export function authToken() {
  return S.token;
}

export function setSession(token) {
  S.token = token;
  try {
    localStorage.setItem("umkm_token", token);
  } catch {
    /* storage may be unavailable */
  }
}

export function clearSession() {
  S.token = null;
  S.me = null;
  S.profile = null;
  S.settings = null;
  try {
    localStorage.removeItem("umkm_token");
  } catch {
    /* ignore */
  }
}

// A 401 from these calls means "wrong old PIN / wrong credentials", not "session expired".
// They must show an inline error and keep the current session alive.
const CREDENTIAL_CHECKS = new Set(["/v1/auth/login", "/v1/auth/change-pin", "/v1/auth/google/exchange"]);

// All backend communication goes through this function. The API base is the same origin
// (backend serves frontend/ in single-origin mode, or the frontend dev server proxies /v1).
export async function api(method, path, body) {
  const headers = {};
  if (S.token) headers.Authorization = `Bearer ${S.token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(path, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined });
  const isJson = (res.headers.get("content-type") || "").includes("application/json");
  if (res.status === 401 && S.token && !CREDENTIAL_CHECKS.has(path)) {
    clearSession();
    if (unauthorizedHandler) unauthorizedHandler();
    throw new Error(t("auth.sessionExpired"));
  }
  if (!res.ok) {
    const data = isJson ? await res.json() : null;
    throw new Error((data && data.error && data.error.message) || t("error.requestFailed", { status: res.status }));
  }
  return isJson ? res.json() : res;
}
