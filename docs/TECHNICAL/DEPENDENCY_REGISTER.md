# DEPENDENCY REGISTER

**Status:** v0.1. There are no npm dependencies. `apps/backend/package.json` has no `dependencies` or `devDependencies`.

## Runtime (provided by Node.js)

| Package / module | Type | Used for | Direct / built-in |
|---|---|---|---|
| `node:sqlite` (`DatabaseSync`) | built-in module | Database, prepared statements, transactions | direct |
| `node:http` | built-in module | HTTP server | direct |
| `node:crypto` | built-in module | scrypt PIN hash, random tokens, SHA-256, UUID | direct |
| `node:fs`, `node:path`, `node:url` | built-in modules | Static files, paths, module dirs | direct |
| `node:events` | built-in module | Test server wait (`once`) | direct (tests) |
| `node:test`, `node:assert/strict` | built-in modules | Automated tests | direct (tests) |

## Runtime requirements

| Tool | Required | Verified version |
|---|---|---|
| Node.js | >= 22.5 (for `node:sqlite`); developed on 24 | v24.22.1 |
| npm | any recent (only runs scripts) | 11.19.1 |

## Not dependencies (no install needed)

Flutter, Dart, Java, Gradle, Android SDK, PostgreSQL, Redis, Docker, browsers, ORM, test frameworks.

## Updating

- Node.js: upgrade the LTS line after running `npm test` on a copy. `node:sqlite` is still marked experimental in Node 24, so read the release notes for `node:sqlite` changes before upgrading.
- No third-party packages to update. If one is added later: record purpose, version, license, and why the built-in option was not enough.
