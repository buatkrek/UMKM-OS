# DESIGN SYSTEM — UMKM OS

Applies to v0.2.1 (session 5 refresh). Source of truth: `frontend/styles.css` (tokens and components), `frontend/src/components/{ui,icons}.js`, `frontend/index.html`, `frontend/assets/`.

## 1. Identity

- **Product:** UMKM OS — the ledger for small Indonesian food businesses.
- **Brand mark:** an open ledger with a rising three-bar chart (original, hand-written SVG). One glyph family, one stroke weight, no illustration logos.
- **Voice of the UI:** calm, plain, factual. Numbers are the main content; decoration stays secondary.
- **Avoided deliberately:** gradient hero banners, stacked rounded cards for every screen, drop-shadow on every element, colored icon confetti, oversized headings, decorative charts.

## 2. Color tokens

All colors are CSS variables in `:root` (light) and `:root[data-theme="dark"]`. Components use tokens only, never raw hex.

| Token group | Light | Dark | Use |
|---|---|---|---|
| `--bg` | `#f3f1ec` warm paper | `#0b1310` | Page background |
| `--surface` / `--surface-2` | `#ffffff` / `#f8f6f1` | `#121b17` / `#16221d` | Cards, insets |
| `--ink-900 / 700 / 500 / 400` | `#17211c` / `#34433b` / `#5b6963` / `#85918b` | `#e9eeeb` / `#c3cec8` / `#93a29a` / `#73837b` | Text hierarchy |
| `--line` / `--line-strong` | `#e5e2d9` / `#cfcabd` | `#223029` / `#33453b` | Borders and dividers |
| `--brand-600` / `--accent` | `#0f513d` | `#1a8a68` / text `#6fd4ad` | Primary actions, active nav |
| `--brand-50` / `--brand-100` | `#edf5f0` / `#d7e8de` | `#13261f` / `#1b372c` | Soft fills, selected states |
| `--amber-600` / `--amber-50` | `#9a5b0b` / `#fbf1de` | `#f0b45c` / `#2a2012` | Warnings, low stock, expiring |
| `--red-600` / `--red-50` | `#a92a1e` / `#fbece9` | `#f08a7f` / `#2b1715` | Negative amounts, danger, alerts |
| `--blue-600` / `--blue-50` | `#1c5a99` / `#e8f1fa` | `#7cb6f0` / `#132232` | Informational accents |
| `--panel` / `--panel-ink` / `--panel-muted` / `--panel-line` | `#0f4a39` / `#f7f4ee` / 74% cream / 18% cream | `#14352a` / `#eef3f0` / 70% / 14% | Statement panels (profit hero) |
| `--seg-bg` / `--seg-ink` | `#e9e6de` / `#4a564f` | `#19261f` / `#b5c6bd` | Segmented controls |
| `--bar-top` / `--bar-comp` / `--bar-zero` | `#16785a` / `#b7b3a6` / `#e3e0d6` | `#25a67d` / `#4a6357` / `#26352e` | Charts |
| `--shadow-sm` / `--shadow-md` / `--shadow-hero` | 2–10 px soft ink shadows | Black shadows | Elevation |

Rules:
- Green means primary action or positive money; amber means attention; red means loss, danger, or alert; blue is neutral information.
- Money sign is shown with `−` for negative values; positive changes use `+`.
- Contrast: body text and all button labels meet WCAG AA on their surfaces in both themes.

## 3. Typography

- **Family:** system UI stack (`system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`). No web fonts, no network requests.
- **Numbers:** `.num` applies `font-variant-numeric: tabular-nums`; all money, quantities, dates, and table figures use it.
- **Scale (mobile):** page title 21 px / 800; hero value 33 px / 800 (40 px desktop); section title 15 px / 700; card heading 15.5 px / 700; body 15 px; list title 14.5 px / 600; secondary 12.5 px; micro label 11.5 px.
- **Kicker:** 9.5 px, 700, letter-spacing 0.14em, uppercase-style "UMKM OS" above the business name in the top bar.
- Headings use tight tracking (`-0.02em` to `-0.035em`); body text stays at 1.5 line-height.

## 4. Spacing and layout

- Base unit 4 px; common gaps 6 / 8 / 10 / 12 / 16 / 18 px.
- Page padding: 16 px mobile, 20 px at ≥560 px, 32 px right with 240 px left content offset in the desktop rail layout.
- Reading width: 720 px (mobile/tablet), 760 px for data-entry and settings, up to 1600 px with per-page grids on desktop.
- `index.html` structure: sticky top bar, main `#view`, navigation (bottom bar → left rail).

## 5. Shape and elevation

| Token | Value | Use |
|---|---|---|
| `--radius-sm` | 8 px | Small badges, inner elements |
| `--radius` | 12 px | Stat cards, inputs, buttons, tiles |
| `--radius-lg` | 16 px | Cards, menu panel |
| Hero / auth tile | 18 px / 17 px | Statement panel, brand logo |
| `--shadow-sm` | 1–2 px ink shadow | Cards (border does most of the work) |
| `--shadow-md` | 10 px 28 px | Menus, toasts |
| `--shadow-hero` | 10 px 22 px brand-tinted | Hero panel, brand logo |

## 6. Icons

- One family in `frontend/src/components/icons.js`: 24×24 view box, 1.8 px stroke, round caps and joins, no fills except small dots.
- Rendered by `icon(name, className)` as inline SVG (`aria-hidden="true"`). Unknown names fall back to `info`.
- Sizes: 20 px default, 16–19 px inside lists/badges, 21–22 px in navigation, 34 px brand logo.
- New in this audit: `search` and `brand`.
- No icon fonts, no emoji as icons, no third-party icon packages.

## 7. Components

| Component | Classes | Notes |
|---|---|---|
| Button | `.btn`, `.primary`, `.soft`, `.danger`, `.ghost`, `.small`, `.lg`, `.block` | Min height 46 px (52 px large, 38 px small); radius 12 px; one primary action per view |
| Link button | `.link-btn` | Text-only secondary action in card headers |
| Segmented control | `.seg`, `.seg-btn`, `.seg-scroll`, `.seg-tabs` | Tabs and period switches; `.seg-scroll` wraps (settings, 5 sections) |
| Chips | `.chip-btn` (+ `.active`) | Filter chips; min-height 40 px; pill shape |
| Radio cards | `.radio-card`, `.radio-main`, `.radio-ic`, `.radio-dot` | Settings choices (theme, language); whole card is the touch target (≥58 px) |
| Avatar | `.avatar` + color presets `brand`, `amber`, `blue`, `rose`, `violet`, `slate`, `gray` | Initials only; 38 px / 34 px small |
| Cards | `.card`, `.card-head`, `.insight`, `.mini-card`, `.stat`, `.link-card` | 16 px radius, 1 px border, subtle shadow |
| Hero panel | `.hero` + `.hero-label`, `.hero-delta`, `.hero-value`, `.hero-split` | Solid deep-green panel with a faint watermark of the original ledger glyph; never a gradient |
| Badges | `.badge.ok`, `.warn`, `.bad`, `.muted`, `.blue` | Status only, never decoration |
| List row | `.list-row`, `.list-main`, `.list-title`, `.list-sub`, `.list-side` | Rows with an icon avatar, two text lines, right-aligned figures |
| Forms | `label`, `input`, `select`, `textarea`, `.money-input`, `.field-hint`, `.inline-warn`, `.choice-row` | 16 px input font (no iOS zoom), 48 px min height, 12 px radius, visible focus ring |
| Search box | `.search-box`, `.search-ic`, `.search-count` | New: filter input with count and empty state |
| Tables | `.data-table`, `.data-row`, `.data-row.head` | Four-column daily breakdown; right-aligned numeric columns, uppercase 11 px header |
| Bar charts | `.vchart`, `.vbar`, `.hbar-row`, `.compare-row`, `.mchart` | Pure CSS bars from real API data; dense mode >14 days; >62 days uses `.xlong` single bars |
| Navigation | `.bottomnav`, `.nav-btn`, `.nav-fab` | Mobile bottom bar with raised Catat button; desktop left rail (see §8) |
| Overlays | `.menu-panel`, `.menu-backdrop`, `.toast`, `.skip-link` | Menu anchored right, Escape closes; toast bottom-centre above the nav |

## 8. Navigation patterns

- **Mobile (<1000 px):** fixed bottom bar, 5 items: Beranda, Produk, Catat (raised primary), Laporan, Usaha. Minimum height 62 px. Top bar holds business name, role + business date, avatar menu.
- **Desktop (≥1000 px):** the same 5 items become a 208 px left rail from top to bottom; the active item gets a soft green background; the Catat button loses its FAB shape. The top bar starts to the right of the rail.
- **Profile menu:** six shortcuts (Profil saya, Pengaturan aplikasi, Tampilan, Bahasa, Preferensi usaha, Keamanan) + Keluar. Opens over a backdrop, closes on Escape, backdrop click, or after a choice.

## 9. Task-specific page layouts

| Page | Mobile | Desktop (≥1000 px) | Why |
|---|---|---|---|
| Beranda | Single column | `.dash-grid`: hero + actions + stats (1.5fr) │ attention + stock + recent (1fr) | Today's numbers next to what needs action |
| Analitik / Ringkasan | Single column | `.report-grid`: metrics, comparison, trend, daily table │ breakdown, top products, insights, tools | Readability of figures and comparisons |
| Produk & Bahan | 1-column cards | `.card-grid` two columns; search across the top | Scan many items quickly |
| Catat | Single 760 px column | Same (no wide grid) | Fast data entry, one focused form |
| Usaha | Single column | `.usaha-grid`: closing + history │ links, staff, security, logout | |
| Settings | 760 px column | Same | Clarity and simple grouping |
| Sign in / onboarding | 440 px column | Centred 560 px | |

## 10. Dark mode and language

- `preferences.js` sets `<html data-theme="light|dark">` and `data-theme-mode="light|dark|system"`; `system` follows `prefers-color-scheme` live.
- `meta[name="theme-color"]` changes with the resolved theme (`#0f513d` light, `#0c1512` dark).
- Charts, tables, forms, dialogs, menus, and the hero all consume tokens, so both themes stay consistent.
- Layout is left-to-right for both Indonesian and English; translate text only, not prices (always `IDR`).
- Date and number formats come from user preferences (`fmtDate`, `fmtNumber`, `fmtMoney`).

## 11. Accessibility

- Visible `:focus-visible` outline (2 px accent). Skip link on first Tab.
- Touch targets: buttons 38–52 px, chips 40 px, radio cards 58 px, nav items 46–62 px, inputs 46–48 px.
- Form controls have labels or `aria-label`; result counts and toasts use `aria-live`.
- Charts carry `role="img"` + `aria-label`; data tables repeat the numbers in text.
- `prefers-reduced-motion` disables transitions, animations, and skeleton shimmer.
- Icon-only buttons (avatar, stepper, clear) have localised `aria-label`.

## 12. Original visual assets

See `frontend/assets/README.md`. All assets were created for UMKM OS in this repository (hand-written SVG; PNGs rasterised from the same geometry with `scripts/make-icons.py`). No third-party assets, no copyrighted icons, no external requests.
