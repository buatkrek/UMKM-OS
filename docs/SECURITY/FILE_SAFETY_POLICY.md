# File Safety Policy

This policy has the highest operational priority in this repo. Read it at the start of every session. When uncertain, preserve the file and ask before changing it.

## 1. Inspect first

Before any change:

1. Read `docs/IMPLEMENTATION_STATUS.md` and `docs/PROJECT_DECISION_LOG.md`.
2. Run `git status` and `git log --oneline -5`.
3. Read existing files before you edit or replace them.
4. Do not assume a file is unused because it looks old or small.

## 2. Never do these without explicit user approval

- Delete files or folders.
- Delete Git branches, commits, or tags.
- Rewrite Git history or force-push.
- Run `git reset --hard` or `git clean -fd`.
- Run broad recursive delete commands.
- Replace an existing module without keeping its original contents.
- Drop or truncate database tables.
- Change repository permissions, collaborators, secrets, or account settings.
- Merge into the default branch or push.

## 3. Branch rules

- Work branch: `development/umkm-os-build`.
- Do not develop directly on the default branch.
- Make small commits with clear messages.
- Preserve uncommitted changes that are not yours.

## 4. Local directory rules

- On the user's Windows machine, the project directory is `E:\UMKM-OS`. Check that it exists before use. Do not overwrite or delete unrelated contents. Do not clean it automatically.
- In this cloud workspace, work only in the chat folder and its branch.
- If the directory is not available, report the issue. Do not pick another path silently.

## 5. Backups

- Make a timestamped archive before risky changes. Store it in `.backups/` (excluded from Git).
- Never overwrite an existing backup. Use `tar -czf`.
- Verify the backup by reading its listing before you continue.
- If backup verification fails, stop.

Commands used:

```bash
mkdir -p .backups
ts=$(date -u +%Y%m%dT%H%M%SZ)
tar -czf ".backups/<label>-$ts.tar.gz" <paths>
tar -tzf ".backups/<label>-$ts.tar.gz" | head
```

## 6. Database rules

- Change the schema only with a new migration in `backend/src/migrations.js`. Never edit an applied migration.
- Migrations must be additive or data-preserving. No `DROP`, no `TRUNCATE`, no destructive `ALTER`.
- SQLite file: `backend/data/umkm-os.db` in dev (ignored by Git; moved from `apps/backend/data/` in session 4). Back it up with the SQLite backup or file copy before migration tests on real data.

## 7. Secrets

- Never commit secrets. Use env vars and `.env` (ignored). `.env.example` holds placeholders only.
- If a secret is found in Git history: report it, do not rewrite history, and tell the user to rotate the credential.

## 8. Session report

At the end of each session, report: created, modified, deleted, moved, and backed-up files. Target: zero unrelated deletions and zero unrelated modifications.

## 9. Known deviations to protect

- Existing blueprint docs under `docs/01-…` through `docs/11-…` and `docs/phase-1/` are the user's prior work. Keep them. Add to them only.

## 10. Session log

| Date (UTC) | Branch | Commit | Notes |
|---|---|---|---|
| 2026-12-15 | development/umkm-os-build | see log | Created policy, backup `.backups/pre-build-20261215T154118Z.tar.gz` (22 files verified) |
| 2026-12-15 | development/umkm-os-build | see log | Session 3 UI/UX redesign. Backup `.backups/pre-redesign-20261215T213431Z.tar.gz` (public/, src/, status docs; listing checked). No files deleted or moved. |
| 2026-12-15 | development/umkm-os-build | see log | Session 4 architecture split + analytics + settings. Backup `.backups/pre-refactor-<ts>.tar.gz` (113 files verified) before moving files. `git mv` moved `apps/backend/{src,tests,public,package.json}` to `backend/`/`frontend/`; old client archived at `docs/archive/frontend-app-v0.1.js`; `API_GUIDE.md`, `CODEBASE_GUIDE.md`, `DEPLOYMENT.md` moved to `docs/archive/`; DB copied to `/tmp/umkm-dev-db-backup-<ts>.db` before migration v2 on the dev DB (`backend/data/umkm-os.db`, untracked, preserved). Temporary `_walk-*.png` screenshots made during the session were removed after final screenshots were saved. Empty leftover directories (`apps/`, `apps/backend/*`, `frontend/assets`) were removed with `rmdir` after confirming they held no files. No unrelated files deleted. |
