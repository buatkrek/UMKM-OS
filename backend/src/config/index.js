// Central configuration. Reads process.env only; secrets never live in source or the frontend.
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
export const BACKEND_ROOT = resolve(HERE, "../..");
export const REPO_ROOT = resolve(BACKEND_ROOT, "..");

export const DEFAULTS = {
  port: 3000,
  host: "0.0.0.0",
  dbPath: resolve(BACKEND_ROOT, "data/umkm-os.db"),
  frontendDir: resolve(REPO_ROOT, "frontend"),
  sessionTtlHours: 24 * 30,
  maxBodyBytes: 100 * 1024,
};

function positiveNumber(value, fallback) {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

export function loadConfig(env = process.env, overrides = {}) {
  const port =
    overrides.port !== undefined
      ? overrides.port
      : env.PORT !== undefined && env.PORT !== ""
        ? Number(env.PORT)
        : DEFAULTS.port;
  if (!Number.isInteger(port) || port < 0 || port > 65535) throw new Error(`PORT tidak valid: ${env.PORT}`);
  const frontendDir =
    overrides.frontendDir !== undefined
      ? overrides.frontendDir
      : env.FRONTEND_DIR !== undefined
        ? env.FRONTEND_DIR || null
        : DEFAULTS.frontendDir;
  return {
    port,
    host: overrides.host !== undefined ? overrides.host : env.HOST || DEFAULTS.host,
    dbPath: overrides.dbPath !== undefined ? overrides.dbPath : env.DB_PATH || DEFAULTS.dbPath,
    // The backend can serve the separate frontend folder for single-origin preview/production.
    // Set SERVE_FRONTEND=0 when a reverse proxy serves frontend/ on its own.
    serveFrontend: overrides.serveFrontend !== undefined ? overrides.serveFrontend : env.SERVE_FRONTEND !== "0",
    frontendDir,
    sessionTtlHours:
      overrides.sessionTtlHours !== undefined
        ? overrides.sessionTtlHours
        : positiveNumber(env.SESSION_TTL_HOURS, DEFAULTS.sessionTtlHours),
    maxBodyBytes: overrides.maxBodyBytes !== undefined ? overrides.maxBodyBytes : positiveNumber(env.MAX_BODY_BYTES, DEFAULTS.maxBodyBytes),
    // Google OAuth is optional. Empty values disable the Google buttons (no fake login).
    google: overrides.google || {
      clientId: env.GOOGLE_CLIENT_ID || "",
      clientSecret: env.GOOGLE_CLIENT_SECRET || "",
      redirectUri: env.GOOGLE_REDIRECT_URI || "",
    },
    // Public origin of the app for OAuth redirects, for example https://app.example.id.
    // When empty, the request host is used (fine for local development behind a registered redirect URI).
    appOrigin: overrides.appOrigin !== undefined ? overrides.appOrigin : env.APP_ORIGIN || "",
  };
}

export const config = loadConfig();
