# INTERNATIONALIZATION GUIDE

**Applies to:** v0.2. Frontend: `frontend/src/i18n/` (`id.js`, `en.js`, `index.js`), `frontend/tests/i18n.test.js`. Backend: `backend/src/modules/insights.js` (Copilot `lang`, insight `code`/`params`/`action_code`).

## Supported languages

| Code | Language | Default | Notes |
|---|---|---|---|
| `id` | Bahasa Indonesia | yes | Default for new users and the sign-in screen |
| `en` | English | no | Full interface translation; money stays IDR |

The selected language is stored per user in `user_settings.language` and cached locally (`localStorage` key `umkm_prefs_v1`) so the sign-in screen and first paint use the right language.

## Dictionary format

Both dictionaries are flat objects with identical keys:

```js
// frontend/src/i18n/id.js
export default {
  "nav.home": "Beranda",
  "analytics.period.month": "Bulanan",
  "laporan.topProductSub": "{qty} terjual · omzet {revenue}",
  ...
};
```

- Key naming: `<area>.<name>[.<subname>]`, lowercase with dots; underscore is allowed in enum-like names (`year_ago`, `checkBestExpense` variants are camelCase only for insight action codes).
- Placeholders use single braces: `{count}`, `{date}`, `{amount}`. The same placeholder names must appear in both languages (checked by the test).
- `id.js` is the fallback: if an `en` key is missing, `t()` shows the Indonesian value. Never rely on that — `npm test` fails on any missing key.

## Using translations in the frontend

```js
import { t, fmtMoney, fmtNumber, fmtPct, fmtDate, fmtDateTime, monthLabel, hasKey } from "./i18n/index.js";

t("home.title");                                  // simple
t("usaha.historySub", { expected, difference });  // with params
t(`analytics.period.${period}`);                  // dynamic enum key
```

Static HTML uses `data-i18n="nav.home"`; `applyStaticText()` in `shell.js` updates those nodes when the language changes.

Formatting helpers follow the current language and user formats:

| Helper | Behaviour |
|---|---|
| `fmtMoney(n)` | Always `IDR` + grouped number from `number_format`; negative uses a minus sign. Never converts currency. |
| `fmtNumber(n, opts)` | `Intl.NumberFormat(number_format, opts)` |
| `fmtPct(v)` | `%` with 1 decimal; returns "—" for null/NaN |
| `fmtDate(iso)` | Uses `date_format`: `DD MMM YYYY` (month name localized by language), `DD/MM/YYYY`, or `YYYY-MM-DD` |
| `fmtDateTime(iso)` | Date + 24-hour time in the current language |
| `monthLabel("2026-12")` | Short month + year in the current language (used in monthly charts) |
| `hasKey(key)` | True when the key exists in the current language |

## Backend localization (codes + params)

The backend does not store translated sentences for new insight cards. It returns stable identifiers and raw values; the frontend formats them:

- Regular insight cards: `{ type, severity, code, params: {...}, action_code, data_refs, title, body, suggested_action }`.
  - `title`, `body`, `suggested_action` remain as Indonesian fallback text for API consumers.
  - The frontend `insightText(card)` in `components/ui.js` looks up `insights.<code>.title`, `insights.<code>.body`, and `insights.action.<action_code>`, formatting params:
    - money params (`profit`, `sales`, `cogs`, `expenses`, `yesterday_profit`, `revenue`, `this_period`, `previous_period`, `difference`, `counted`, `expected`, `tolerance`, `amount`, `median`, `a`, `b`, `delta`, `operating_expenses`) → `fmtMoney`
    - percent params (`pct`, `revenue_pct`, `margin_a`, `margin_b`) → `%`
    - `date` → `fmtDate`; other numbers → `fmtNumber`
  - `low_stock` and `expiring_soon` build their item lists from `data_refs` using `insights.low_stock.item` and `insights.expiring_soon.item`.
- Analytics insights (`services/analyticsInsights.js`): `{ code, severity, params, action_code }`; same dictionary keys.
- Copilot: `POST /v1/copilot` accepts `{ question, lang: "id" | "en" }`. The frontend sends the current interface language; the backend answers with localized wording for its built-in intents (profit, products, expenses, stock, pricing) and localized note. `question` is still matched against Indonesian and English keywords.
- Dead Stock suggestions: the API returns each item's `type` (`stock`, `slow_product`, `expiring_lot`, `slow_ingredient`); the UI renders `deadStock.suggest.<type>`.

### Rules for new insight cards

1. Pick a new `code` and `action_code` (snake_case).
2. Put all numbers, money, dates, and names in `params` (no formatted sentences in new fields).
3. Add `insights.<code>.title`, `insights.<code>.body`, and `insights.action.<action_code>` to BOTH `id.js` and `en.js`.
4. `npm test` in `frontend/` scans `backend/src/modules/insights.js` and `backend/src/services/analyticsInsights.js` for `code:` and `action_code:` values and fails if any translation is missing.

## Adding a new language

1. Copy `frontend/src/i18n/en.js` to `<code>.js` and translate every value (keep placeholders and key names).
2. Register it in `frontend/src/i18n/index.js`: `export const DICTS = { id, en, <code> };`.
3. Backend: add the code to `LANGUAGES` in `backend/src/services/settingsService.js` (migration CHECK constraints currently allow `id` and `en` — add a new migration to widen the CHECK if you add a language to the settings enum), add `lang` handling in `modules/insights.js` for Copilot.
4. Add the language name/label keys (`language.<code>`, `language.<code>Desc`) to all dictionaries and the radio list in `pages/settings.js`.
5. Add the language option to `DICTS`-driven tests in `frontend/tests/i18n.test.js`; run `cd frontend && npm test` and `cd backend && npm test`.

## Known limitation: API error messages

Validation and error messages returned by the API (`error.message`) are Indonesian only (for example "PIN lama salah.", "Uang diterima kurang dari total belanja."). They are shown as toasts/inline errors as received. Errors surfaced with an HTTP status but no message use `error.requestFailed` (localized). Translating backend messages would require an error-code catalog on the API; this is listed as a remaining task.

## Tests

`cd frontend && npm test` → `frontend/tests/i18n.test.js` (4 tests):

1. Key parity, non-empty values, matching placeholders between `id` and `en`.
2. All literal `t("...")` and `data-i18n` keys in the frontend exist in both dictionaries.
3. Dynamic key families used by templates exist.
4. Backend insight `code` and `action_code` values have translations in both languages.

Backend tests check `lang` on Copilot and the localized insight fields (`backend/tests/api.test.js`, `analytics.test.js`).

## Conventions and pitfalls

- Do not concatenate translated fragments; use placeholders in one string.
- Do not put currency symbols in dictionaries; `fmtMoney` adds the currency code.
- Keep numbers in `params` for insights; formatting belongs to the frontend.
- When changing existing Indonesian copy, update both files together.
- Dates and months: use `fmtDate`/`monthLabel`, not `toLocaleDateString` directly.
