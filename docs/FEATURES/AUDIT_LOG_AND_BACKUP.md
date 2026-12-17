# Audit Log, Permissions, Backup/Restore, Onboarding and Notifications

Session 6 (v0.3.0). This document covers the product-maturity work.

## A. Audit log

Every important operation already wrote a row to `audit_logs` in earlier versions; v0.3 adds a read API and a read-only viewer.

- **API:** `GET /v1/audit-logs` — owner only. Query: `limit` (1–200, default 50), `action` (exact action key), `before` (ISO cursor on `created_at` for older pages). Response: `{ logs: [{ id, action, entity_type, entity_id, detail, ip, created_at, actor: { id, name } | null }], has_more, next_before, actions: [distinct action keys for this business] }`. Newest first. There is **no** update or delete endpoint; the table is append-only from the API. Cashiers get 403.
- **Recorded fields:** business (`business_id`), actor (`actor_user_id`), `action`, `entity_type`, `entity_id`, `detail` (JSON with previous/new values, reasons, counts), `ip`, `created_at`.
- **Actions written today:** `login` (with `method: pin|google|demo`), `logout`, `auth.change_pin`, `auth.google_link`, `auth.google_unlink`, `session.revoke_others`, `profile.update`, `settings.update`, `business.create`, `business.update`, `product.create`, `product.update`, `product.archive`, `ingredient.create`, `recipe.update`, `stock.purchase`, `stock.opname`, `stock.waste`, `sale.create`, `sale.void`, `expense.create`, `expense.void`, `closing.create`, `member.add`, `copilot.ask`, `insight.feedback`, `demo.reset`.
- **UI:** Usaha → **Riwayat aktivitas** card (owner only): filter by activity type, rows show translated action label, date/time, actor, short detail (reason/note/changed), entity type, and a "Muat lebih banyak" button when `has_more`.
- **Indexes (migration v3):** `idx_audit_business_action (business_id, action, created_at)`, `idx_audit_business_created (business_id, created_at)`.

## B. Role-based access control

All checks are in the backend router (`roles` option) and `requireBusiness(session)`; the frontend only hides controls for good UX. Verified by `backend/tests/maturity.test.js` and the demo tests.

| Capability | Owner | Cashier |
|---|---|---|
| Dashboard, today summary, own profile/settings, active sessions | yes | yes |
| Create sale, view sales list | yes | yes |
| Void sale (same day, open day) | yes | no (403) |
| Expenses: create, list, void | yes | create/list yes; void no (403) |
| Products/ingredients view | yes | yes |
| Product / ingredient / recipe changes, archive | yes | read only (403 for writes) |
| Catalog overview (`/v1/catalog`) | yes | no |
| Stock purchase | yes | yes |
| Stock opname, waste | yes | no (403) |
| Daily closing (preview, create, history) | yes | preview/history yes; closing create no (403) |
| Reports summary, CSV export, Analytics report | yes | no (403) |
| **Analytics Excel export** | yes | no (403) |
| Copilot, insights, dead-stock, simulator | yes | Copilot/insights/simulator no (403); dead-stock owner only |
| Business settings, staff (members) | yes | no (403) |
| Audit log | yes | no (403) |
| Demo reset (`POST /v1/demo/reset`) | demo owner only | no (403) |
| Onboarding checklist | owner sees checklist | API works, UI hides checklist |

Existing accounts and roles are unchanged by v0.3; server-side rules from earlier sessions are preserved.

## C. Backup and restore

Operator/server-level scripts (shell + file system), not exposed through the HTTP API. Therefore an ordinary user in the app can never restore or download another business's backup.

### Backup — `scripts/backup.sh`

- `DB_PATH` (default `backend/data/umkm-os.db`), `BACKUP_DIR` (default `.backups`).
- Refuses to overwrite an existing backup file; never deletes old backups.
- Steps: validate the live database (`scripts/db-check.mjs`: open read-only, `PRAGMA integrity_check`, required tables present, schema version) → archive with `tar -czf` keeping the path `backend/data/umkm-os.db` inside the archive → list and extract the archive to a temp folder and run the same DB check on the extracted file (if anything fails the broken archive is removed) → write `<archive>.sha256` → append a line to `<BACKUP_DIR>/history.log` (`timestamp backup path size sha256`).
- Output: `Backup verified: .backups/db-<UTC timestamp>.tar.gz`.

### Restore — `scripts/restore.sh <archive>` or `--latest`

- Validates the archive (tar listing, extract, `db-check`), verifies `.sha256` when present, and prints what will be replaced.
- Requires confirmation: interactive prompt (`Type RESTORE`) or `CONFIRM_RESTORE=yes` for scripted use; refuses in non-interactive shells otherwise.
- Makes a **safety backup** of the current database first: `.backups/pre-restore-<ts>.tar.gz` (or `.corrupt.db` if the current DB fails the integrity check); never overwritten.
- Replaces the database atomically (copy next to the target, then `mv -f`), re-runs `db-check` on the restored file, and appends `restore` to `history.log`.
- Stop the backend before restoring and start it again afterwards.
- `scripts/db-check.mjs <file>` can be used alone to validate any database or backup contents.

Backups are full-database archives (all businesses). Restoring is an operator decision; there is no per-business restore, so one tenant's user cannot trigger a restore that affects another tenant. Document this in deployment runbooks and restrict shell access to the server (see `docs/SECURITY/SECURE_CONFIGURATION.md`).

Tested manually with a copy of the development database in a temp folder: backup, checksum, non-interactive restore refused, confirmed restore with safety backup, history log lines, `--latest`.

## D. Notification center — evaluation and decision

Evaluated for: low stock, expiring ingredients, unusual waste, negative profitability, unusual expense increases, important insights.

Decision for v0.3.0: **do not build a separate notification center**. The existing, data-driven surfaces already cover these needs without adding a second system to maintain:

- Home shows the top three **"Perlu perhatian"** insight cards (Guardian: negative profit, profit drop, cash difference, expense jump, low margin, etc.) and the **stock check** card for low stock and expiring lots.
- Reports → Dead Stock Rescue lists slow products, expiring lots, and slow ingredients.
- Reports → Copilot answers profitability and cost-increase questions; Analytics has rule-based insight cards.
- All of these are computed from recorded business data (no fake alerts) and require no configuration.

Gaps that remain, documented in `KNOWN_ISSUES.md`: no persistent read/unread inbox, no push/email delivery, no per-user notification thresholds, and the home list is capped at three cards. If a real inbox is needed, it should be built as a projection over these same rules (with a `notifications` table and read state), not as a new rule engine.

## E. New-user onboarding

- **API:** `GET /v1/onboarding` → `{ steps: [{ key, done, count }], completed_count, total: 7, all_done, is_demo, role }`. Steps: `business` (always done once a business exists), `product`, `ingredient`, `recipe`, `stock` (any active ingredient with stock > 0), `sale` (any completed sale), `report` (`onboarding_events` row `report_viewed` for this user and business).
- `POST /v1/onboarding/event { event: "report_viewed" }` records the first report view (idempotent via primary key `(business_id, user_id, event)`). Fired (fire-and-forget) when the owner opens Laporan summary or Analytics.
- **UI:** Home shows a **"Langkah awal"** checklist card for owners when a step is still open and the business is not the demo. Completed rows show a check; open rows are buttons that jump to the right place (business settings, products, ingredients, sale entry, reports). Nothing blocks the user; the card disappears when all steps are done. Existing businesses with data see only the remaining step(s) (for example "View your first financial report").
- Demo businesses never show the checklist.
- Table `onboarding_events (business_id, user_id, event, created_at)` added in migration v3; cleaned up on demo reset.

## Tests

- `backend/tests/maturity.test.js` (3 tests): audit actions recorded with actor and before/after details, filters and cursor pagination, immutability (no write/delete endpoints; PATCH/DELETE return 404/405), owner-only access and business isolation; RBAC matrix for cashiers; onboarding progression with real records and report view tracking.
- `backend/tests/demo.test.js`: `demo.reset` audit entry, demo isolation/reset.
- Manual script test of `scripts/backup.sh` / `scripts/restore.sh` / `scripts/db-check.mjs`.
- Browser (Playwright): audit card renders and filters, report-view step completes and removes the checklist, demo reset card and confirmation work, demo badge appears.
