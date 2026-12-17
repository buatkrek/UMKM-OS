# VERSIONS AND DEPENDENCIES

**Verified on:** 2026-12-15, cloud build machine (Linux x86_64).

## Exact versions in use

| Component | Version | Source of truth |
|---|---|---|
| Node.js | v24.22.1 | `node --version` |
| npm | 11.19.1 | `npm --version` |
| SQLite | 3.53.4 | `SELECT sqlite_version()` via `node:sqlite` |
| `node:sqlite` | built into Node 24 | `node -e "import('node:sqlite')"` |
| Git | 2.43.0 | `git --version` |
| Backend app version | 0.2.0 | `backend/package.json` |
| Frontend app version | 0.2.0 | `frontend/package.json` |
| Database schema | v2 (`initial_schema`, `profile_settings_analytics_indexes`) | `schema_migrations` table |

## Declared in `backend/package.json`

- `version`: `0.2.0`
- `type`: `module`
- `engines.node`: `>=22.5.0`
- `dependencies`: none
- `devDependencies`: none
- scripts: `start`, `dev`, `test` (`node --test`), `migrate`, `seed`

## Declared in `frontend/package.json`

- `version`: `0.2.0`
- `type`: `module`
- `engines.node`: `>=24` (frontend tests use `node --test`)
- `dependencies`: none
- `devDependencies`: none
- scripts: `start` (`node serve.js`), `dev`, `test` (`node --test tests/*.test.js`)

There is no `package-lock.json` in either folder because there are no packages to lock. No bundler, CSS framework, or UI library is used.

## Browser requirements (frontend)

| Feature | Minimum |
|---|---|
| ES modules (`<script type="module">`) | Chrome 61+, Firefox 60+, Safari 11+, Edge 16+ |
| CSS custom properties, grid, flexbox | Same generation |
| `Intl.NumberFormat` / `Intl.DateTimeFormat` | Same generation |
| `crypto.randomUUID()` (fallback provided) | Modern browsers; fallback for older ones |
| `matchMedia("(prefers-color-scheme: dark)")` | For theme mode `system` |

The app is served over HTTP(S); `fetch` and `localStorage` must be available.

## Not installed on the build machine

Flutter, Dart, Java/JDK, Gradle, Android SDK, Kotlin, PostgreSQL, Redis, Docker, sqlite3 CLI, Python packages for this project, any browser test runner package (Playwright via chat tooling only).

## Toolchain for the planned Android app (not verified)

The blueprint targets Flutter, Dart, Android SDK, JDK, Gradle, Kotlin. No versions are recorded because none were installed or tested. When that work starts: record exact versions from `flutter --version`, `java -version`, and the Gradle wrapper, then update this file.

## Why each piece exists

| Piece | Used for | Direct |
|---|---|---|
| Node.js HTTP server (`node:http`) | Serve `/v1` API and static frontend | yes |
| `node:crypto` | scrypt PIN hashing, token generation, SHA-256, UUIDs | yes |
| `node:sqlite` | Embedded SQL database | yes |
| `node:test` + `node:assert/strict` | Backend and frontend tests | yes (tests) |
| `node:fs`, `node:path`, `node:url` | Config paths, static files, seed, migrate, frontend dev server | yes |
| Browser `fetch`, `localStorage`, `Intl`, `matchMedia` | API calls, session/preferences cache, formatting, system theme | browser built-in |

## Version 0.3.0 note (session 6, 2026-12-17)

No dependencies were added or upgraded. Application version is `0.3.0` in `backend/package.json` and `frontend/package.json`. New built-ins used: `node:zlib` (`deflateRawSync` + `crc32` implemented in `backend/src/lib/xlsx.js` for the XLSX writer) and `node:sqlite` `DatabaseSync` in `scripts/db-check.mjs`. Node v24.22.1 / npm 11.19.1 / SQLite 3.53.4 as before. New optional environment variables: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`, `APP_ORIGIN`; backup scripts read `DB_PATH` and `BACKUP_DIR`.

## Updating safely

1. Read the Node release notes for `node:sqlite` changes (still an experimental built-in module).
2. Run tests on a copy of the repo with the new Node version: `cd backend && npm test` and `cd frontend && npm test`.
3. Run `cd backend && npm run migrate` on a copy of a real database.
4. Update this file, `CHANGELOG.md`, and `TECHNICAL/VERSION_COMPATIBILITY.md`.
