# TECH STACK

> **Note (v0.2):** current stack and paths are in [../VERSIONS_AND_DEPENDENCIES.md](../VERSIONS_AND_DEPENDENCIES.md) and [../PROJECT_STRUCTURE.md](../PROJECT_STRUCTURE.md); this file describes the v0.1 monolith.

**Status:** As built in v0.1 (2026-12-15). Versions verified on the build machine.

| Layer | Choice | Version | Why |
|---|---|---|---|
| Runtime | Node.js (ESM, JavaScript) | v24.22.1 | Built-in SQLite, test runner, HTTP, crypto. Zero external dependencies |
| Language | JavaScript (ES modules) | ESM | No build step; Node runs the source directly |
| Database | SQLite via `node:sqlite` (`DatabaseSync`) | SQLite 3.53.4 | Embedded, file-based, real SQL and constraints. PostgreSQL planned for cloud sync |
| HTTP server | `node:http` with a small router in `src/http.js` | built-in | ~150 lines; no framework needed at this size |
| Auth | `node:crypto` scrypt PIN hash, opaque bearer tokens (SHA-256 stored) | built-in | No secret-signing key to leak; tokens can be revoked |
| Client | Vanilla JS single-page app, mobile-first CSS | no framework | Runs on low-end Android browsers, small payload, served by the same server |
| Styling | `public/styles.css`, 8-pt spacing, 48 px targets | — | Matches the UX blueprint |
| Tests | `node:test` + `node:assert` | built-in | Unit + HTTP integration tests |
| Package manager | npm (scripts only, no dependencies) | 11.19.1 | Lockfile not needed; no third-party packages |
| Server | `apps/backend/src/index.js` | — | One process, modular monolith |

## Planned, not installed

| Layer | Planned | When |
|---|---|---|
| Mobile app | Flutter + Dart + SQLite (Drift) | When an Android build environment exists |
| Cloud database | PostgreSQL (managed, Jakarta/Singapore) | With sync phase |
| OTP, OCR, speech, LLM, QRIS live, storage | Third-party providers behind interfaces | Phase 3+ |
| Billing | Payment gateway subscription | Phase 4 |

## Not used, and why

- **NestJS/Fastify**: adds dependencies without a need at this size. The module boundary is kept by folder and by route groups.
- **TypeScript**: no typechecker is installed in this environment; plain ESM keeps the build reproducible. Can be added later with `tsc`.
- **Docker**: not available on the build machine; a container file can be added when deployment starts.
