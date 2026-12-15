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
| Database schema | v1 (`initial_schema`) | `schema_migrations` table |

## Declared in `apps/backend/package.json`

- `engines.node`: `>=22.5.0`
- `dependencies`: none
- `devDependencies`: none

There is no `package-lock.json` because there are no packages to lock.

## Not installed on the build machine

Flutter, Dart, Java/JDK, Gradle, Android SDK, Kotlin, PostgreSQL, Redis, Docker, sqlite3 CLI, Python packages for this project.

## Toolchain for the planned Android app (not verified)

The blueprint targets Flutter, Dart, Android SDK, JDK, Gradle, Kotlin. No versions are recorded because none were installed or tested. When that work starts: record exact versions from `flutter --version`, `java -version`, and the Gradle wrapper, then update this file.

## Why each piece exists

| Piece | Used for | Direct |
|---|---|---|
| Node.js HTTP server | Serve `/v1` API and static client | yes |
| `node:crypto` | scrypt PIN hashing, token generation, SHA-256, UUIDs | yes |
| `node:sqlite` | Embedded SQL database | yes |
| `node:test` | Unit and integration tests | yes (tests) |
| Browser `fetch`, `localStorage` | Client API calls and session | browser built-in |

## Updating safely

1. Read the Node release notes for `node:sqlite` changes (experimental module).
2. Run `npm test` on a copy of the repo with the new Node version.
3. Run `npm run migrate` on a copy of a real database.
4. Update this file and `TECHNICAL/VERSION_COMPATIBILITY.md`.
