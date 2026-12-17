# Google Sign-In and Sign-Up

Status: **implemented; requires Google Cloud credentials to go live** (session 6, v0.3.0).
The OAuth 2.0 Authorization Code + OpenID Connect flow is complete on the backend and the frontend, and is covered by automated tests with a fake Google client plus real RS256/JWKS verification tests. It has **not** been tested against live Google servers because no Google Cloud credentials exist in this environment. Without credentials the Google button is hidden and the endpoints refuse with a clear error — the app never fakes a Google login.

## User interface

- Login and Registration tabs on the sign-in screen show **"Lanjutkan dengan Google / Continue with Google"** below an "atau / or" divider, with the official multicolour Google "G" mark and a neutral white button.
- The button is rendered only when `GET /v1/auth/config` reports `google_enabled: true`. It is an `<a href="/v1/auth/google/start">` — a plain top-level navigation to the backend, so no token ever touches frontend code.
- **Try Demo** appears in the same area when `demo_enabled` is true.
- Settings → Keamanan shows a **Google account** card only when Google is configured or the account is already linked: "Hubungkan Google" (starts linking for the signed-in user), "Lepas Google" (with confirmation; hidden for Google-only accounts that have no PIN), the linked Google email, and status badges.
- After the redirect back to the app, the SPA exchanges the one-time code for a session, or shows a translated error toast.

## Configuration (Google Cloud Console)

1. Open <https://console.cloud.google.com/> → create or choose a project.
2. **APIs & Services → OAuth consent screen**: choose External (or Internal for a Workspace), set app name, support email, developer contact. Add scopes `openid`, `email`, `profile` (non-sensitive). While in Testing, add test users; publish when ready.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID → Web application**.
   - Authorized JavaScript origins: `http://localhost:3000` for local development and every public origin that serves the app, e.g. `https://app.example.id`. (Origins are not used by the code flow itself, but Google requires them for a Web client and for One Tap in the future.)
   - Authorized redirect URIs: **exactly** `http://localhost:3000/v1/auth/google/callback` and/or `https://app.example.id/v1/auth/google/callback`. Scheme, host, port, and path must match the value the backend sends. The path is always `/v1/auth/google/callback` on the backend origin.
4. Copy the Client ID and Client Secret.
5. Set environment variables for the backend (see `.env.example`; never commit real values):

```bash
GOOGLE_CLIENT_ID=xxxxxxxx.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=xxxxxxxx
# Optional; empty = <request origin>/v1/auth/google/callback
GOOGLE_REDIRECT_URI=https://app.example.id/v1/auth/google/callback
# Public origin of the SPA used for the redirect back to the app.
# Empty = derived from X-Forwarded-Proto / Host; set it when a reverse proxy terminates TLS
# or when the browser-visible origin differs from what the backend sees.
APP_ORIGIN=https://app.example.id
```

6. Restart the backend. `GET /v1/auth/config` should now return `google_enabled: true`, and the login screen shows the Google button.
7. Register every environment in the Google client (local, staging, preview, production) or create separate clients per environment. Preview/local hostnames (for example `https://<preview-host>`) must be added as an Authorized redirect URI and `APP_ORIGIN`/`GOOGLE_REDIRECT_URI` must match that host.

If any of the three Google variables is empty, Google is disabled: the button is hidden and `/v1/auth/google/start`, the callback, `/v1/auth/google/link/start`, `/exchange`, and `/unlink` fail cleanly (`not_configured` / 400).

## Flow

1. Browser → `GET /v1/auth/google/start`. The backend creates a random `state`, stores `sha256(state)` in `oauth_states` (mode `login`, TTL 10 min), sets an `HttpOnly; SameSite=Lax; Path=/v1/auth/google` (plus `Secure` when `X-Forwarded-Proto: https`) cookie `umkm_oauth_state` containing the raw state, and redirects 302 to Google (`response_type=code`, `scope=openid email profile`, `redirect_uri`).
2. Google → `GET /v1/auth/google/callback?code=…&state=…`. The backend:
   - loads the state row by hash, deletes it immediately (one-time), checks it exists, is not expired, and matches the cookie (constant-time compare);
   - handles `error=access_denied` as `cancelled`;
   - exchanges the code server-side (`POST https://oauth2.googleapis.com/token`) using the client secret and the same redirect URI (the secret never leaves the backend);
   - verifies the ID token: RS256 only, `kid` lookup in Google JWKS (`https://www.googleapis.com/oauth2/v3/certs`, cached per HTTP `max-age` clamped to 300–3600 s, refresh once on unknown `kid`), RSA-SHA256 signature, `iss` ∈ {`https://accounts.google.com`, `accounts.google.com`}, `aud` = client ID, `exp` > now, `iat` not in the future (60 s skew), non-empty `sub`.
   - **Login/sign-up mode:** finds the user by `google_sub`. Existing user → new session. New user → requires `email_verified === true`; if an account with the same email already exists, the login is **refused** (`account_exists`) — accounts are never merged automatically by email. A new user row gets a synthetic phone `google:<sub>`, an unusable PIN hash (`!google:<random>`; it never starts with `scrypt$` so PIN login is impossible), and the Google email.
   - **Link mode** (started from Settings while signed in): the target user comes from the saved state row (verified session at start), not from the browser. Rejects if the Google identity belongs to another user (`google_in_use`), if the account is already linked to a different Google identity (`link_conflict`), or if the account is disabled. Otherwise stores `google_sub`, `google_email`, `google_linked_at` (and fills the email if empty and not taken).
   - Creates a session and a one-time exchange code (`oauth_codes`, TTL 2 min, stores the session token hash + token).
   - Redirects to `${APP_ORIGIN}/?google=ok&code=<one-time code>` (or `?google=linked`, or `?google_error=<code>`). The session token is never put in the URL.
3. SPA → `POST /v1/auth/google/exchange { code }`. The backend deletes the code row (single use), checks expiry (2 min), loads the session (active, not revoked, not expired) and the active user, and returns `{ token, expires_at, user, business_id, role }`. The SPA removes the query string with `history.replaceState` and stores the token like a normal login (`setSession`).
4. Linking start: `POST /v1/auth/google/link/start` (authenticated) returns `{ url }` and sets the same state cookie; the SPA navigates to `url`. On return `?google=linked` shows a toast and opens Settings → Keamanan.

### Error codes (`?google_error=…`)

| Code | Meaning |
|---|---|
| `not_configured` | Google env variables are missing on the server |
| `cancelled` | User cancelled at Google or no code returned |
| `state` | Missing/expired/replayed state, or state cookie mismatch |
| `token_exchange` | Code exchange or ID token verification failed (invalid/expired token, wrong audience/issuer, bad signature) |
| `email_unverified` | New Google account without a verified email |
| `account_exists` | Email already belongs to an existing account; sign in with phone + PIN and link Google from Settings |
| `google_in_use` | This Google account is already linked to another UMKM OS account |
| `link_conflict` | The signed-in account is already linked to a different Google account |
| `account_disabled` | The account is not active |
| `server_error` | Unexpected database error during the callback |

The SPA maps each code to Indonesian and English messages (`google.error.*` keys) and falls back to a generic message.

## Account linking cases

| Case | Result |
|---|---|
| New user signs up with Google | New user + session; no business yet → onboarding page. Synthetic phone key; cannot log in with PIN. |
| New Google email, existing account with same email | Refused (`account_exists`). No merge. |
| Existing Google user signs in again | Same user (looked up by `google_sub`), new session, last login updated, audit `login` with `{ method: "google" }` |
| Existing user (phone + PIN) connects Google | Settings → Keamanan → Hubungkan Google → verified state + session row → `google_sub` attached to that user; audit `auth.google_link`. Business, role, and ownership unchanged. |
| Same Google account already linked elsewhere | `google_in_use` (during linking) or login goes to the owning user (during sign-in) |
| Different Google account on an already-linked account | `link_conflict`; unlink first |
| Cancel / fail at Google | `cancelled` / error toast; existing session (if any) stays valid |
| Access another business | Business comes only from `business_members` of the signed-in user; Google identity does not choose a business. No endpoint accepts a business id from the client. |
| Unlink | `POST /v1/auth/google/unlink` clears the Google columns; audit `auth.google_unlink`. Blocked with 409 for Google-only accounts (no usable PIN). |
| Logout / session revocation | Normal session handling; Google has no long-lived token stored, so logout revokes access completely. |

## Endpoints

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/v1/auth/config` | public | `{ google_enabled, demo_enabled }` |
| GET | `/v1/auth/google/start` | public | rate limit 30 / 10 min; 302 to Google or `?google_error=not_configured` |
| GET | `/v1/auth/google/callback` | public | rate limit 60 / 10 min; state + code handling |
| POST | `/v1/auth/google/exchange` | public | rate limit 60 / 10 min; body `{ code }`; returns session |
| POST | `/v1/auth/google/link/start` | session | returns `{ url }` and sets state cookie (400 when not configured) |
| GET | `/v1/auth/google/status` | session | `{ enabled, linked, google_email, can_unlink }` |
| POST | `/v1/auth/google/unlink` | session | `{ ok: true }`; 409 for Google-only accounts |

Session lifetime uses the normal `SESSION_TTL_HOURS` (default 720 h). `/v1/auth/me` and `userPublic` include `google_linked` and `google_email`.

## Files

- `backend/src/services/googleAuth.js` — `googleEnabled`, `createGoogleClient({ clientId, clientSecret })` (`buildAuthUrl`, `exchangeAndVerify`, `verifyIdToken`, JWKS cache), injectable `fetchImpl`/`now` for tests.
- `backend/src/modules/googleAuthRoutes.js` — routes above.
- `backend/src/lib/crypto.js` — added `timingSafeEqualHex`.
- `backend/src/config/index.js` — `google: { clientId, clientSecret, redirectUri }`, `appOrigin`.
- `frontend/src/pages/auth.js` — Google and Try Demo buttons, auth config loading.
- `frontend/src/main.js` — `handleGoogleReturn()` (exchange, linked, errors, URL cleanup).
- `frontend/src/pages/settings.js` — Google account card in Security.
- `frontend/src/services/api.js` — `/v1/auth/google/exchange` 401 is treated as a credential error, not session expiry.
- `backend/tests/googleAuth.test.js` — 8 tests: disabled config, new sign-up + one-time code, existing login/logout/revoked session, no auto-merge + linking + `google_in_use` + unlink, Google-only unlink 409 + `link_conflict`, cancelled/unverified/bad state/replay/expired/exchange failure, real RS256 + JWKS cache/rotation/issuer/audience/expiry.

## Verification status

- Automated tests pass (fake Google client for the route flow; real RSA keys + generated JWKS for token verification).
- Browser: with config faked to `google_enabled: true`, the Google button renders (G logo, "Continue with Google", href `/v1/auth/google/start`); clicking it when the server has no credentials redirects with `google_error=not_configured`; error codes and bogus exchange codes show translated toasts and the URL is cleaned. These UI checks used a mocked config / error redirects only.
- **Not verified:** a real round-trip with Google (accounts.google.com login, real consent screen, real token endpoint). This requires the credentials and redirect URIs above.
