# TROUBLESHOOTING

Errors seen during the build, with the fix that worked. **Applies to:** v0.2 (`backend/` + `frontend/`).

## `Cannot find module '.../tests'` when running `npm test`

Cause: `node --test tests/` treats `tests/` as a file on Node 24.
Fix: backend script is `node --test` (auto-discovers `*.test.js`); frontend script is `node --test tests/*.test.js`. Run each from its folder (`backend/` or `frontend/`).

## `sqlite ok` check fails / `node:sqlite` not found

Cause: Node older than 22.5.
Fix: install Node 24 LTS (`node --version`), then rerun.

## `EADDRINUSE` (port already in use)

Find and stop the old server you started (use its PID), or use another port:

```bash
PORT=3001 npm start          # from backend/
FRONTEND_PORT=5174 npm start # from frontend/
```

Do not kill processes by broad name patterns. Check `ps aux | grep "src/index.js"` and kill the specific PID. The frontend dev server picks its backend target from `API_ORIGIN`.

## Backend started but the page is blank / `The requested module ... does not provide an export named ...`

Cause: a missing or wrong export between frontend modules (ES modules fail silently in the console).
Fix: open the browser console or import `/src/main.js` to read the error; fix the import; hard-reload (Ctrl+Shift+R). Static files are served with `Cache-Control: no-cache`, but a cached CSS/JS from before a change can still hide new styles during development.

## Old UI or old CSS still shows after a change

The server sends `no-cache`, but a service worker or browser cache may keep the old file. Hard-reload the page. `frontend/serve.js` also sends `no-cache`.

## `fetch` to `/v1` returns 502 through the frontend dev server

Cause: backend not running or wrong `API_ORIGIN`.
Fix: start the backend first (`cd backend && npm start`), or set `API_ORIGIN=http://127.0.0.1:<port>` before `cd frontend && npm start`. The proxy returns `proxy_error` with the target it tried.

## 403 on the root page through a workspace preview hostname

The hosting preview proxy requires its sign-in cookie; a raw `curl` to the public preview URL returns 403 while `curl -H "Host: <preview-host>" http://127.0.0.1:3000/` returns 200. Open it in the browser panel instead. This is not an app error.

## `Seed gagal: Provided value cannot be bound to SQLite parameter`

Cause: old seed passed an id for a menu product to the ingredient lookup.
Fix: already fixed (`ing[key] || prod[key]` in `backend/src/seed.js`). Re-run `npm run seed`; never delete a database with real data.

## Seed prints "Database sudah berisi data. Seed dilewati"

Expected. Seed never overwrites. Use a new file: `cd backend && DB_PATH=/tmp/demo.db npm run seed`.

## Database file moved after the split (v0.1 → v0.2)

Old path `apps/backend/data/umkm-os.db`; new path `backend/data/umkm-os.db`. The existing dev DB was moved, not recreated. If your local checkout still points to the old path, either move your file to `backend/data/umkm-os.db` or set `DB_PATH` to the old file. Run `cd backend && npm run migrate` to apply migration v2 (additive).

## Migration fails on an old database

Cause: an older DB with a conflicting object, or a migration error.
Fix: restore the backup taken before migrating (see SECURITY/BACKUP_AND_RECOVERY.md), read the error from `npm run migrate`, and test the migration on a copy first (`DB_PATH=/tmp/copy.db npm run migrate`). Never edit an applied migration; add a new one.

## `403 Hari YYYY-MM-DD sudah ditutup`

The day is closed. Use another date, or for development start a fresh database. There is no reopen endpoint yet.

## `422 Uang di laci berbeda Rp X dari perkiraan. Tulis catatan singkat.`

Closing with a difference needs a note (required by the API). Add a note like "Selisih hitung".

## `422 Uang diterima kurang dari total belanja.`

For cash sales, `amount_paid` must cover the total after discount.

## `422 Satuan kg tidak bisa diubah ke ml`

Unit conversion only works inside the same family: g/kg, ml/l, or count units. Use a matching unit.

## Analytics page shows empty state or "—" for margin

- "No data" cards are normal when the period has no completed sales or recorded expenses (for example a previous month or last year in a fresh demo DB).
- Margin shows "—" when revenue is 0 for the period.
- If the comparison says there is no baseline, the previous period has no data; try another comparison or period.
- Check that you are signed in as the **owner**; cashiers get "Owner only" on the Reports and Analytics tabs (API returns 403).

## Analytics filter does not change

The custom period needs both `from` and `to`; custom comparison needs `from_b` and `to_b`; `from` must not be after `to`; ranges over 366 days are rejected with a toast. Click **Tampilkan / Show** after editing custom dates.

## Theme or language does not stay after reload

- Theme/language are saved to the account via `PATCH /v1/settings`. If the request fails, a toast shows the API error and the previous value is restored.
- On the sign-in screen they are only cached locally in `localStorage` (`umkm_prefs_v1`) and sync to the account after login.
- In a private window with storage blocked, the cache is skipped; after login the server value still applies.

## Settings section tabs wrap or scroll

On narrow screens (320–390 px) the five section tabs wrap onto two rows. This is expected.

## Login loops back to the sign-in screen / "Sesi berakhir"

- Token expired or revoked (logout, PIN change, revoked other sessions): sign in again.
- If a 401 appears on every request, check that the `Authorization: Bearer <token>` header is sent.
- Clear `localStorage` item `umkm_token` in the browser only if you accept signing in again.

## Backend test count changed (22 → 33)

Expected in v0.2: `analytics.test.js` and `settings.test.js` were added. Frontend has 4 i18n tests. Run `cd backend && npm test` and `cd frontend && npm test`.

## Frontend test fails: "missing Indonesian keys" / "missing English keys"

Add the new key to BOTH `frontend/src/i18n/id.js` and `frontend/src/i18n/en.js`. If the failure names `insights.<code>...`, a backend insight code lacks translations — add `insights.<code>.title/body` and `insights.action.<action_code>` to both dictionaries (see INTERNATIONALIZATION_GUIDE.md).

## Manifest 403 through a preview URL

The local server returns 200 for `/manifest.webmanifest`; the preview proxy may block it. It does not affect app use.

## Browser automation timed out on login

Use one action per step with a short wait (about 1–2 s) after clicks; the client re-renders the view from the server after each action.

## Windows PowerShell: `PORT=3000 npm start` not recognized

PowerShell does not use `VAR=value command`. Use:

```powershell
$env:PORT = "3000"
npm start
```

## `Permission denied` on a folder in the cloud workspace

Another chat's folder is protected. Work only in this chat's folder.

## Need to reset local demo data

Stop the server, move `backend/data/umkm-os.db` to a backup name (do not delete it), then from `backend/` run `npm run migrate && npm run seed`.
