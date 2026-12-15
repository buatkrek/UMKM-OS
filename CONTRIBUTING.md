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
- New route: decide its role requirement, add it to `docs/API_DOCUMENTATION.md`.
- New table or column: append a migration in `backend/src/migrations.js` (additive only).
- Backend code lives in `backend/src`; frontend code lives in `frontend/src` (ES modules, see `docs/FRONTEND_GUIDE.md`).
- Client: escape all dynamic text with `esc()`; no inline event handlers (CSP blocks them). Add new UI text to both `frontend/src/i18n/id.js` and `en.js`.
- Use CSS tokens from `frontend/styles.css`; never hard-code colors, so light and dark themes both work.

## Tests

```bash
cd backend && npm test       # unit + API + analytics + settings tests
cd frontend && npm test      # i18n key parity, used keys, insight codes
```

Or `bash scripts/test.sh` from the repo root.

- Add a unit test for calculation/validation changes (`backend/tests/hpp.test.js`, `analytics.test.js`).
- Add an integration test for API changes (`backend/tests/api.test.js`, `analytics.test.js`, `settings.test.js`), including an authorization or isolation check when a new route is added.
- Add insight `code`/`action_code` translations to both dictionaries; `frontend/tests/i18n.test.js` checks them.
- Run the tests that cover your change before declaring it done. Do not claim a test passed unless you saw it pass.

## Documentation

Update the matching doc when behavior changes:

- Feature status: `docs/IMPLEMENTATION_STATUS.md`
- Decisions: `docs/PROJECT_DECISION_LOG.md` and `docs/TECHNICAL/TECHNICAL_DECISIONS.md`
- API: `docs/API_DOCUMENTATION.md`
- Analytics formulas/periods: `docs/FINANCIAL_ANALYTICS.md`
- Settings/profile/language: `docs/USER_SETTINGS_GUIDE.md`, `docs/INTERNATIONALIZATION_GUIDE.md`
- Changes: `CHANGELOG.md`

## End of session report

List: decisions made, docs updated, features implemented, files created/modified, tests run with results, build status, branch and commits, security issues, files deleted/moved/renamed (target: none), backups made, credentials needed, known limits, next task.
