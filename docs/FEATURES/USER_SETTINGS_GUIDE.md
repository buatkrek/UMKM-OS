# USER SETTINGS GUIDE — v0.2.1

**Verified:** 2026-12-17 (session 5) in a real browser plus automated API tests (`backend/tests/settings.test.js`). The longer session-4 guide is at [../USER_SETTINGS_GUIDE.md](../USER_SETTINGS_GUIDE.md); this page records the current, tested behavior.

Open settings from the top-bar avatar menu or from **Usaha → Pengaturan usaha & akun**. Five sections: Profil saya, Tampilan, Bahasa, Preferensi usaha, Keamanan.

## 1. Profil saya

| Field | Editable | Rules | Verified |
|---|---|---|---|
| Nama tampilan | yes | 2–80 characters, required | Save → toast "Profil tersimpan."; top bar and menu show the new name; survives reload |
| Nomor HP | no | Login identity; disabled input | — |
| Email | yes | Optional; format `nama@domain.tld`; max 254; unique across accounts; lowercase; empty clears | API tests (valid, invalid, duplicate, clear) |
| Avatar | yes | 6 presets: brand, amber, blue, rose, violet, slate | Save blue → top-bar avatar class `blue`; persists; initials preview updates live while typing the name |

Account card: role, account id, created date, member since, last login, active session count, business name, currency.

**Fixed in session 5:** the section could not save before because `$` was not imported in `settings.js`; the form showed `$ is not defined`.

## 2. Tampilan

| Setting | Options | Behavior | Verified |
|---|---|---|---|
| Tema | Terang, Gelap, Ikuti sistem | Applies at once via `html[data-theme]`; `system` follows the device and changes live | Dark → reload → dark; logout → sign-in screen dark → login → dark; system → light on this device |
| Format tanggal | `DD MMM YYYY`, `DD/MM/YYYY`, `YYYY-MM-DD` | Applies to dates across the app, including the top bar | `DD/MM/YYYY` → top bar shows `17/12/2026` immediately; sample updates |
| Format angka | `id-ID`, `en-US` | Applies to all numbers and money grouping; currency stays IDR | Sample shows `IDR 1,234,567` |

All values are saved to the user's account (`PATCH /v1/settings`) and cached in `localStorage` (`umkm_prefs_v1`) for instant first paint.

## 3. Bahasa

- Bahasa Indonesia (default) and English.
- Switching re-renders the current screen immediately, updates `<html lang>`, nav labels, insight cards, dates, and Copilot answers; stored per user.
- Verified: settings title "Settings & profile", nav Home/Products/Record/Reports/Business, persists after reload; back to Indonesian.
- **Limitation:** error messages that come from the API are Indonesian only (see `docs/DEVELOPMENT/KNOWN_ISSUES.md` K-01).

## 4. Preferensi usaha (owner only; cashier sees read-only summary)

| Field | Notes | Verified |
|---|---|---|
| Nama usaha, nomor, alamat | Shown in the top bar; saved with `PATCH /v1/business` | Save + revert verified |
| Zona waktu | WIB (Asia/Jakarta), WITA (Asia/Makassar), WIT (Asia/Jayapura) — defines the business date | API test changes to WITA; UI derives "today" again after save |
| Jam mulai hari | 0–12; activity before that hour counts to the previous business day | API tests |
| Toleransi kas (Rp) | Closing difference above this raises a Guardian alert; a note is still required for any difference | API tests |
| Mata uang | **IDR only**, shown as a disabled read-only field. Changing display currency never converts stored amounts; the API rejects other currencies | API test rejects USD; UI field is disabled with value IDR |
| Periode laporan bawaan | day, week, month (default), quarter, year | Changing it updates the Analytics period immediately in the same session; persists; API rejects unknown values |

**Fixed in session 5:** business save failed with `$ is not defined`; default period only worked after reload; the one-option currency dropdown was replaced by a read-only field.

## 5. Keamanan

### Ganti PIN
- Fields: PIN lama, PIN baru, ulangi PIN baru. 4–6 digits (`pattern="[0-9]*"`, `minlength=4`, `maxlength=6`).
- Client checks that the two new PIN entries match ("PIN baru dan ulangan tidak sama.").
- Confirmation dialog: all other sessions will be signed out.
- Wrong old PIN shows the inline error "PIN lama salah." and **keeps the current session** (fixed in session 5: previously a 401 logged the user out).
- Success: revokes all other sessions of the user, keeps the current session, writes audit `auth.change_pin`, shows toast "PIN diganti. Sesi lain dikeluarkan."
- Verified in the browser: 1234 → 1235 → 1234; old PIN rejected, new PIN accepted, current session valid throughout.

### Sesi aktif
- Lists the latest sessions (max 50) with created time, expiry, status (Aktif / Sudah keluar) and "Sesi ini" marker. Tokens are never returned.
- "Keluarkan sesi lain" asks for confirmation, revokes every other active session, and reports the count. Verified: 2 active → 1.

### Keluar
- Available in the avatar menu, in Usaha, and in Keamanan; asks for confirmation; revokes the current session on the server; the client clears the token and all account data in memory (cart, reports, lists) before showing the sign-in screen.

## API summary

| Method | Path | Notes |
|---|---|---|
| GET / PATCH | `/v1/profile` | `name`, `email`, `avatar`; returns user, account, business |
| GET / PATCH | `/v1/settings` | `theme`, `language`, `date_format`, `number_format`, `default_period`; unknown keys → 400 |
| GET | `/v1/auth/me` | User, business, role, today, preferences |
| GET | `/v1/auth/sessions` | Session list |
| POST | `/v1/auth/sessions/revoke-others` | Revoke all except current |
| POST | `/v1/auth/change-pin` | Wrong old PIN → 401; success revokes other sessions |
| PATCH | `/v1/business` | Owner only; includes `currency` (IDR only) |

## Database and isolation

Migration v2 adds `users.email`, `users.avatar`, `users.updated_at`, `businesses.currency`, `user_settings`, and indexes (see `docs/DATABASE_GUIDE.md`). Settings are per user id; automated tests prove that changing one user's theme/language/profile does not affect another account, and a cashier cannot change business preferences (403).

## Known limits

Email is not verified; no PIN reset by email/SMS; avatar presets only; IDR only; API error text is Indonesian; sign-in screen theme/language come from the local cache until login.

## Google account (v0.3.0)

Settings → **Keamanan** shows an **Akun Google / Google account** card. The card is hidden when Google sign-in is not configured on the server and the account has no linked Google identity.

- **Hubungkan Google / Connect Google** (when Google is configured and the account is not linked): calls `POST /v1/auth/google/link/start`, navigates to Google, and returns to the app with `?google=linked`. The signed-in account and its business stay the same; only `google_sub`, `google_email`, and `google_linked_at` are added. The Google email is copied to the profile email only when the profile email is empty and not already used.
- **Lepas Google / Unlink Google** (linked accounts with a usable phone + PIN): confirmation dialog, then `POST /v1/auth/google/unlink`; toast and card refresh. Audit `auth.google_unlink`.
- Accounts created with Google only (no phone/PIN) show the linked email and an explanation instead of the unlink button; `POST /v1/auth/google/unlink` returns 409 for them.
- Errors from the link flow appear as translated toasts (`google.error.*`): `google_in_use` (Google account already linked to another UMKM OS account), `link_conflict` (this account already has a different Google account), `cancelled`, `state`, `token_exchange`, `server_error`.
- The login screen shows **Lanjutkan dengan Google / Continue with Google** only when the server reports `google_enabled: true`. See `docs/FEATURES/GOOGLE_SIGN_IN.md` for the Google Cloud setup and the full flow.

This is a separate section from the existing profile/settings APIs; no existing settings keys changed.
