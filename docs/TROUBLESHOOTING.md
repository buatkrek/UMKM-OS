# TROUBLESHOOTING

Errors seen during the build, with the fix that worked.

## `Cannot find module '.../tests'` when running `npm test`

Cause: `node --test tests/` treats `tests/` as a file on Node 24.
Fix: `package.json` script is `node --test` (auto-discovers `*.test.js`). Run tests from `apps/backend`.

## `sqlite ok` check fails / `node:sqlite` not found

Cause: Node older than 22.5.
Fix: install Node 24 LTS (`node --version`), then rerun.

## `TypeError: Cannot read properties of null (reading 'port')` at startup

Cause: old `src/index.js` read `server.address()` before listening.
Fix: already fixed; the port is read inside `server.on("listening")`. Pull the latest branch.

## Port already in use (`EADDRINUSE`)

Find and stop the old server you started (use its PID), or use another port:

```bash
PORT=3001 npm start
```

Do not kill processes by broad name patterns. In this workspace: check `ps aux | grep "src/index.js"` and kill the specific PID.

## `Seed gagal: Provided value cannot be bound to SQLite parameter`

Cause: old seed passed an id for a menu product to the ingredient lookup.
Fix: fixed in `src/seed.js` (`ing[key] || prod[key]`). Re-run `npm run seed` after deleting only the dev database file you created (`apps/backend/data/umkm-os.db*`). Never delete a database with real data.

## Seed prints "Database sudah berisi data. Seed dilewati"

Expected. Seed never overwrites. Use a new file: `DB_PATH=/tmp/demo.db npm run seed`.

## `403 Hari YYYY-MM-DD sudah ditutup`

The day is closed. Use another date, or for development start a fresh database. There is no reopen endpoint yet.

## `422 Uang di laci berbeda Rp X dari perkiraan. Tulis catatan singkat.`

Closing with a difference needs a note (required by the API). Add a note like "Selisih hitung".

## `422 Uang diterima kurang dari total belanja.`

For cash sales, `amount_paid` must cover the total after discount.

## `422 Satuan kg tidak bisa diubah ke ml`

Unit conversion only works inside the same family: g/kg, ml/l, or count units. Use a matching unit.

## Login loops back to the sign-in screen

- Token expired or revoked (logout, PIN change): sign in again.
- If a 401 appears on every request, check that the `Authorization: Bearer <token>` header is sent.
- Clear `localStorage` item `umkm_token` in the browser only if you accept signing in again.

## Manifest 403 through the preview URL

The local server returns 200 for `/manifest.webmanifest`; the preview proxy blocks it. It does not affect app use.

## Browser automation timed out on login

Use one action per step with a short wait (about 2 s) after clicks; the client re-renders the view from the server after each action.

## Windows PowerShell: `PORT=3000 npm start` not recognized

PowerShell does not use `VAR=value command`. Use:

```powershell
$env:PORT = "3000"
npm start
```

## `Permission denied` on a folder in the cloud workspace

Another chat's folder is protected. Work only in this chat's folder.

## Need to reset local demo data

Stop the server, move `apps/backend/data/umkm-os.db` to a backup name (do not delete it), then `npm run migrate && npm run seed`.
