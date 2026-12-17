# Frontend visual assets

All files in this folder are **original works created for UMKM OS** in this repository.
They are not copied from, traced from, or derived from any other product, brand, icon set, or illustration.
License: the same as the repository (see `LICENSE`).

| File | Purpose | Format | How it is used |
|---|---|---|---|
| `logo-mark.svg` | Brand mark: an open ledger with a rising three-bar chart | SVG, hand-written | Favicon, `manifest.webmanifest` icon |
| `app-icon.svg` | Full app icon (mark on a deep-green tile) | SVG, hand-written | Manifest icon (any size) |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | Raster app icons | PNG, generated from `app-icon.svg` geometry by `scripts/make-icons.py` | Manifest, home screen, iOS |
| `empty-ledger.svg` | Empty-state illustration: a blank ledger sheet under a small awning | SVG, hand-written | Reserved for empty states (optional) |

Interface icons live in `frontend/src/components/icons.js` as one consistent inline SVG family
(24×24 view box, 1.8 stroke, round caps and joins). The brand glyph uses the same stroke style.
No third-party icon fonts, images, or network requests are used.
