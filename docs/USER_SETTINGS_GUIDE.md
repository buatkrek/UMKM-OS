# USER SETTINGS GUIDE

**Applies to:** v0.2.1 (browser-verified 2026-12-17; see also [FEATURES/USER_SETTINGS_GUIDE.md](FEATURES/USER_SETTINGS_GUIDE.md)). Backend: `backend/src/services/settingsService.js`, `backend/src/repositories/settingsRepository.js`, `backend/src/controllers/settingsController.js`. Frontend: `frontend/src/pages/settings.js`, `frontend/src/services/preferences.js`, `frontend/src/shell.js` (profile menu).

Open settings from the top-bar avatar (profile menu) or from Usaha → "Pengaturan & profil". The settings screen has five sections: **Profil saya**, **Tampilan**, **Bahasa**, **Preferensi usaha**, **Keamanan**.

## 1. Profile

| Field | Editable | Rules |
|---|---|---|
| Name (`name`) | yes | 2–80 characters |
| Phone (`phone`) | no | Used for login; disabled input in the UI |
| Email (`email`) | yes | Optional, valid format, max 254 characters, unique across users, lowercase; empty string clears it. No verification email is sent yet. |
| Avatar | yes | Six presets: `brand` (green), `amber`, `blue`, `rose`, `violet`, `slate`; initials shown from the display name. Photo upload is not supported. |

- `GET /v1/profile` returns `{ user, account, business }`: account includes role, business id, member since, active sessions count; the user object includes last login and timestamps.
- `PATCH /v1/profile` accepts any of `name`, `email`, `avatar`; writes audit `profile.update` with before/after values.
- The account card shows role, account id, created date, member since, last login, active sessions, business name, and currency.
- Saving updates `S.me` via `loadMe()` and calls `refreshChrome()`, so the top bar and profile menu show the new name/avatar immediately. (Save was broken in v0.2.0 by a missing `$` import; fixed and browser-verified on 2026-12-17.)

## 2. Appearance (Tampilan)

- Theme mode: `light`, `dark`, `system` (default `system`).
  - `system` follows the device `prefers-color-scheme` and changes live when the device switches.
  - Resolved theme sets `<html data-theme="light|dark">`; `data-theme-mode` keeps the selected mode.
  - Swatch/preview note shows which theme is active now ("Tema aktif saat ini: …").
- Date format: `DD MMM YYYY` (default, e.g. "15 Des 2026" / "15 Dec 2026"), `DD/MM/YYYY`, `YYYY-MM-DD`.
- Number format: `id-ID` (1.234.567, default) or `en-US` (1,234,567).
- A live sample shows the current date and `IDR 1.234.567` in the chosen formats.
- Changes apply immediately without reload and are saved per user.

Theme tokens live in `frontend/styles.css`: light is `:root`, dark is `:root[data-theme="dark"]`. Components use only CSS variables, so new UI gets both themes automatically.

## 3. Language (Bahasa)

- Interface language: `id` (Bahasa Indonesia, default) or `en` (English).
- Changing it updates all labels, buttons, insight cards, Copilot answers (re-queried with `lang`), and date/month names immediately, and sets `<html lang>`.
- Money stays in the business currency (IDR) regardless of language; number grouping follows the number format setting.
- The preference is saved to the user's account, so it follows the user to other browsers/devices.
- On the sign-in screen, language and theme can be switched before login (stored in the local cache only until sign-in).
- Details for translators: [INTERNATIONALIZATION_GUIDE.md](INTERNATIONALIZATION_GUIDE.md).

## 4. Business preferences (Preferensi usaha)

Editable by the **owner**; cashiers see a read-only summary with an "owner only" note.

| Field | Notes |
|---|---|
| Business name, phone, address | Shown in the top bar and reports |
| Time zone | `WIB` (Asia/Jakarta), `WITA` (Asia/Makassar), `WIT` (Asia/Jayapura); determines business date and "today" |
| Day start hour | 0–12; sales/expenses before this hour count to the previous business day |
| Cash tolerance (Rp) | Closing difference above this amount raises a Guardian alert; a note is always required for any difference |
| Currency | `IDR` only. Changing display currency does not convert stored amounts; no other currency is accepted. |
| Default report period | `day`, `week`, `month` (default), `quarter`, `year` — initial period when opening Laporan → Analitik (stored in user settings, not the business row) |

Saving calls `PATCH /v1/business` (and `PATCH /v1/settings` when the default period changed), reloads `/v1/auth/me`, refreshes the top bar, applies a new default period to Analytics in the same session, and shows a toast. The currency field is a disabled read-only `IDR` input (not a one-option select).

## 5. Security (Keamanan)

### Change PIN

- Fields: old PIN, new PIN, repeat new PIN; PIN is 4–6 digits (validated by the API).
- Client-side check: new PIN must match the repeat field ("PIN baru dan ulangan tidak sama").
- A confirmation dialog explains that all other sessions will be signed out.
- `POST /v1/auth/change-pin` verifies the old PIN, hashes the new PIN with scrypt, revokes all other sessions of the user, keeps the current session active, writes audit `auth.change_pin`, and returns `{ revoked_other_sessions }`. A wrong old PIN returns 401; the client shows it inline and keeps the session (fixed 2026-12-17).
- Inline errors from the API are shown in the section and persist until the next attempt.

### Active sessions

- `GET /v1/auth/sessions` lists the latest sessions with created time, expiry, and status; the current session is marked "Sesi ini" / "This session", active sessions show "Aktif", revoked ones "Sudah keluar".
- "Keluarkan sesi lain" / "Sign out other sessions" asks for confirmation, calls `POST /v1/auth/sessions/revoke-others`, and reports how many sessions were revoked.
- Sessions expire after `SESSION_TTL_HOURS` (default 720 hours / 30 days).

### Logout

- Available in the profile menu, in Usaha, and in Security; asks for confirmation.
- `POST /v1/auth/logout` revokes the current session; the client clears the token and returns to sign-in.

## API summary

| Method | Path | Notes |
|---|---|---|
| GET | `/v1/profile` | Profile, account, business summary |
| PATCH | `/v1/profile` | `name`, `email`, `avatar` |
| GET | `/v1/settings` | `preferences`, `defaults`, `options`, `business`, `updated_at` |
| PATCH | `/v1/settings` | `theme`, `language`, `date_format`, `number_format`, `default_period`; unknown keys rejected with 400 |
| GET | `/v1/auth/me` | Now includes `user.email`, `user.avatar`, `preferences` |
| GET | `/v1/auth/sessions` | List sessions |
| POST | `/v1/auth/sessions/revoke-others` | Revoke all except current |
| POST | `/v1/auth/change-pin` | Revokes other sessions |
| PATCH | `/v1/business` | Owner only; includes `currency` (IDR) |

## Database

Migration v2 (`profile_settings_analytics_indexes`) adds:

- `users.email` (nullable, unique index where not null), `users.avatar` (default `brand`), `users.updated_at`.
- `businesses.currency` (default `IDR`, CHECK `currency = 'IDR'`).
- `user_settings(user_id PRIMARY KEY, theme, language, date_format, number_format, default_period, updated_at)` with CHECK constraints on each enum.
- Indexes to speed up analytics and session lookups.

Defaults are filled on first read (`ensurePreferences`); a missing row is created on first get/update, never overwriting existing values.

## Privacy and isolation

- Preferences, profile, email, and sessions are per user id. One user's settings never change another user's account (covered by `backend/tests/settings.test.js`).
- Email and phone are never exposed to other businesses. PIN hashes never leave the server.
- Changing theme/language/profile writes an audit log entry (`settings.update`, `profile.update`) scoped to the user's business.

## Known limits

- Email is not verified; no password/PIN reset by email/SMS yet.
- No photo avatar upload.
- Currency is IDR only.
- API validation messages are Indonesian regardless of the selected language.
- Theme/language on the sign-in screen use the local cache; they sync to the account after login.
