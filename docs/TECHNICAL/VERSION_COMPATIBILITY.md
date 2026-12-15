# VERSION COMPATIBILITY

**Status:** Verified on 2026-12-15 on Linux x86_64 (cloud build machine).

| Component | Version | Constraint |
|---|---|---|
| Node.js | v24.22.1 | >= 22.5.0 (declared in `package.json` `engines`); `node:sqlite` required |
| npm | 11.19.1 | scripts only |
| SQLite (bundled in Node) | 3.53.4 | bundled; do not depend on a system sqlite binary |
| Database schema | migration v1 | append-only; new migrations must work on top of v1 |
| API | `/v1` | breaking changes need `/v2` or a documented migration |
| Web client | served from same origin as API | no separate build; works in evergreen mobile browsers |
| Android / Flutter | not installed | mobile app deferred |

## Environment constraints found on the build machine

- No Flutter, Dart, Java, Gradle, Android SDK: no Android build or emulator run was possible.
- No PostgreSQL, Redis, Docker, sqlite3 CLI.
- npm registry reachable, but no packages were needed.
- No Windows environment: `E:\UMKM-OS` and PowerShell commands are documented for the user's machine, not executed here.

## Compatibility rules

1. Keep `node:sqlite` usage to the `DatabaseSync` API in `db.js` so a driver change is localized.
2. Test on the minimum Node version before claiming support below 24.
3. SQL uses plain SQLite syntax. When moving to PostgreSQL, replace `?` placeholders, `AUTOINCREMENT`-free UUID keys already fit, and check `INSERT OR ...` usage (none currently).
