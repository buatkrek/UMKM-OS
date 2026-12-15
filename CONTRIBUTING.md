# Contributing

## Before you touch anything

Read [docs/SECURITY/FILE_SAFETY_POLICY.md](docs/SECURITY/FILE_SAFETY_POLICY.md). It has the highest priority.

- Never delete existing files, rewrite history, force-push, or run `git reset --hard` / `git clean -fd` without explicit approval.
- Inspect before editing. Preserve existing content.
- Make a timestamped backup (`.backups/`, not in Git) before risky changes.

## Branch and commits

- Work branch: `development/umkm-os-build`. Do not develop directly on the default branch.
- Use descriptive commit messages (what changed and why). Keep commits focused.
- Do not merge into the default branch or push without approval.
- Do not commit `.env`, `*.db`, backups, or secrets.

## Start of a session

1. Read the file safety policy.
2. `git status` and `git log --oneline -5`.
3. Read `docs/IMPLEMENTATION_STATUS.md` and the latest entries in `docs/PROJECT_DECISION_LOG.md`.
4. Continue from the "Next unfinished task" in the status file.

## Coding conventions

- Node.js ESM JavaScript, zero runtime dependencies. Ask in a decision log entry before adding a package.
- Money is integer rupiah; use `roundRupiah`.
- Validate input with `src/lib/validate.js`. Throw `AppError` helpers (`badRequest`, `forbidden`, `notFound`, `conflict`, `unprocessable`).
- Every business query filters by `business_id` from the session.
- Never delete financial rows: void or reverse with audit.
- New route: decide its role requirement, add it to `docs/TECHNICAL/API_SPECIFICATION.md` and `docs/API_GUIDE.md`.
- New table or column: append a migration in `src/migrations.js` (additive only).
- Client: escape all dynamic text with `esc()`; no inline event handlers (CSP blocks them).

## Tests

```bash
cd apps/backend
npm test
```

- Add a unit test for calculation/validation changes (`tests/hpp.test.js`).
- Add an integration test for API changes (`tests/api.test.js`), including an authorization or isolation check when a new route is added.
- Run the tests that cover your change before declaring it done. Do not claim a test passed unless you saw it pass.

## Documentation

Update the matching doc when behavior changes:

- Feature status: `docs/IMPLEMENTATION_STATUS.md`
- Decisions: `docs/PROJECT_DECISION_LOG.md` and `docs/TECHNICAL/TECHNICAL_DECISIONS.md`
- API: `docs/TECHNICAL/API_SPECIFICATION.md`, `docs/API_GUIDE.md`
- Changes: `CHANGELOG.md`

## End of session report

List: decisions made, docs updated, features implemented, files created/modified, tests run with results, build status, branch and commits, security issues, files deleted/moved/renamed (target: none), backups made, credentials needed, known limits, next task.
