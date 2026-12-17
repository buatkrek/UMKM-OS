# DATABASE GUIDE

**Status:** v0.3 (schema version 3). SQLite through Node's built-in `node:sqlite`. Design background: [TECHNICAL/DATABASE_DESIGN.md](TECHNICAL/DATABASE_DESIGN.md) (written for v1; this guide is current).

## Technology and location

| Item | Value |
|---|---|
| Engine | SQLite 3.53.4 (bundled with Node 24) |
| Driver | `node:sqlite` `DatabaseSync` (synchronous, single process) |
| Local file | `backend/data/umkm-os.db` (override with `DB_PATH`) |
| Tests | in-memory (`:memory:`), fresh for each test server |
| Seed | `backend/src/seed.js` → `npm run seed` (small dev seed) and `backend/src/seedDemo.js` → `npm run seed:demo` / `npm run demo:reset` (isolated 3-year demo; not a migration) |

The `data/` directory contents (`*.db`, `*.db-wal`, `*.db-shm`) are in `.gitignore`. Never commit a database file.

## Schema and migrations

- Schema is defined only in `backend/src/migrations.js` as an ordered list. Migrations are append-only; never edit an applied migration.
- On startup, `openDb()` creates `schema_migrations` if missing and applies pending migrations, each inside a transaction. A failure rolls back and stops startup.
- CLI: `cd backend && npm run migrate` applies pending migrations and prints the applied list.

### Migration v1 — `initial_schema`

Tables: `users`, `businesses`, `business_members`, `outlets`, `sessions`, `categories`, `products`, `recipes`, `recipe_items`, `transactions`, `transaction_items`, `expenses`, `inventory_movements`, `daily_closings`, `audit_logs`, `schema_migrations`.

Key facts: money columns are integer rupiah; `transaction_items` stores `unit_price_snapshot` and `hpp_snapshot`; `transactions.status` is `completed` or `voided`; `expenses.status` is `recorded` or `voided`; stock is the sum of `inventory_movements.qty_delta`; a partial unique index prevents double stock deduction for the same sale line.

### Migration v2 — `profile_settings_analytics_indexes` (new in v0.2)

Additive only:

| Change | Purpose |
|---|---|
| `users.email TEXT` (nullable) + unique index on `lower(email)` where not null | Optional profile email; unique across users |
| `users.avatar TEXT NOT NULL DEFAULT 'brand'` | Avatar preset: `brand`, `amber`, `blue`, `rose`, `violet`, `slate` |
| `users.updated_at TEXT` | Last profile update |
| `businesses.currency TEXT NOT NULL DEFAULT 'IDR'` with `CHECK (currency = 'IDR')` | Display currency; IDR only, no conversion |
| `user_settings` table: `user_id TEXT PRIMARY KEY REFERENCES users(id)`, `theme TEXT NOT NULL DEFAULT 'system' CHECK (...)`, `language TEXT NOT NULL DEFAULT 'id' CHECK (...)`, `date_format TEXT NOT NULL DEFAULT 'DD MMM YYYY' CHECK (...)`, `number_format TEXT NOT NULL DEFAULT 'id-ID' CHECK (...)`, `default_period TEXT NOT NULL DEFAULT 'month' CHECK (period IN ('day','week','month','quarter','year'))`, `updated_at TEXT NOT NULL` | Per-user appearance, language, formats, default analytics period |
| Indexes on `transactions(business_id, business_date, status)`, `transaction_items(transaction_id)` and `(product_id)`, `expenses(business_id, business_date, status)`, `sessions(user_id)` | Faster analytics, reports, and session listing |

Existing rows keep their data; defaults apply to new columns. The dev database was upgraded with `npm run migrate` after a file backup (see session 4 log in `docs/SECURITY/FILE_SAFETY_POLICY.md`).

### Adding a migration

1. Back up the database (see SECURITY/BACKUP_AND_RECOVERY.md).
2. Append `{ version: N+1, name, sql }` to `migrations`. Never edit an applied migration.
3. Use additive SQL only (`CREATE TABLE`, `ALTER TABLE ADD COLUMN`, `CREATE INDEX`). No `DROP`, no `TRUNCATE`.
4. Test: copy the DB file, run `DB_PATH=<copy> npm run migrate` from `backend/`, run `cd backend && npm test`, check the app.

## Seed data

`npm run seed` (from `backend/`) creates data only when `users` is empty:

- Owner "Bu Sari" (phone `081234567890`, PIN `1234`), business "Warung Bu Sari", outlet "Outlet Utama".
- 10 ingredients, 6 menu products, 4 recipes, stock purchases (some with expiry dates), 6 sales across three days (including one unpaid), 2 expenses.
- A `user_settings` row is created on first read/update of settings; the seed does not need to insert it.

Run with `DB_PATH=/tmp/other.db npm run seed` to seed another file. The script refuses to touch a non-empty database.

## Common queries (read-only)

```sql
-- stock on hand per ingredient
SELECT p.name, COALESCE(SUM(m.qty_delta), 0) AS qty, p.unit
FROM products p LEFT JOIN inventory_movements m ON m.product_id = p.id AND m.business_id = p.business_id
WHERE p.business_id = '...' AND p.kind = 'ingredient' GROUP BY p.id;

-- expected cash for an open day
SELECT COALESCE(SUM(CASE WHEN payment_method='cash' AND is_paid=1 THEN total ELSE 0 END),0) AS cash_sales
FROM transactions WHERE business_id='...' AND business_date='2026-12-15' AND status='completed';

-- net profit inputs for a period (matches the app formulas)
SELECT
  (SELECT COALESCE(SUM(total),0) FROM transactions WHERE business_id=? AND business_date BETWEEN ? AND ? AND status='completed') AS revenue,
  (SELECT COALESCE(SUM(CAST(ROUND(i.hpp_snapshot * i.qty) AS INTEGER)),0)
     FROM transaction_items i JOIN transactions t ON t.id=i.transaction_id
    WHERE t.business_id=? AND t.business_date BETWEEN ? AND ? AND t.status='completed') AS cogs,
  (SELECT COALESCE(SUM(amount),0) FROM expenses WHERE business_id=? AND business_date BETWEEN ? AND ? AND status='recorded') AS opex;

-- user preferences
SELECT theme, language, date_format, number_format, default_period FROM user_settings WHERE user_id = '...';
```

## Analytics queries and indexes

The analytics report is served by `backend/src/repositories/analyticsRepository.js`:

- Sales metrics: `transactions WHERE business_id = ? AND status = 'completed' AND business_date BETWEEN ? AND ?`.
- COGS: join `transaction_items` and sum `ROUND(hpp_snapshot * qty)`.
- Expenses: `expenses WHERE business_id = ? AND status = 'recorded' AND business_date BETWEEN ? AND ?`.
- Top products: group `transaction_items` by `product_id` for completed sales in the range; `name_snapshot` is used for the display name.
- Monthly rows: group by `substr(business_date, 1, 7)`; the service pairs months of Period A and Period B.

If query plans become slow on large data sets, check `EXPLAIN QUERY PLAN` for the composite indexes added in v2.

### Migration v3 — `google_auth_demo_environment` (new in v0.3)

Additive only:

| Change | Purpose |
|---|---|
| `users.google_sub TEXT`, `users.google_email TEXT`, `users.google_linked_at TEXT` + unique partial index on `google_sub` where not null | Google identity linked to an account; one Google account per user. Google-only users have phone `google:<sub>` and a pin hash starting with `!google:` (unusable for login) |
| `businesses.is_demo INTEGER NOT NULL DEFAULT 0` | Marks the isolated demo business (`demo-biz`); reset only touches rows whose business has `is_demo = 1` |
| `oauth_states` table (`state_hash` PK, `mode` login/link, `user_id`, `session_id`, `redirect_to`, `expires_at`, `created_at`) | One-time OAuth state, stored as SHA-256 hash, 10-minute TTL; cleaned on new OAuth starts |
| `oauth_codes` table (`code_hash` PK, `token`, `expires_at`, `created_at`) | One-time SPA exchange codes (2-minute TTL) that map to a created session; deleted on use |
| `onboarding_events` table (`business_id`, `user_id`, `event`, `created_at`, PK `(business_id, user_id, event)`) | Tracks the `report_viewed` onboarding step; deleted for the demo business on reset |
| Indexes `idx_audit_business_action (business_id, action, created_at)` and `idx_audit_business_created (business_id, created_at)` | Audit log filters and cursor pagination |
| Index `idx_transactions_void_of (void_of)` | Fast lookup of void reversals; keeps demo reset fast |
| Index `idx_movements_business_date (business_id, business_date)` | Purchases/movements by period (ingredient cost increases, stock checks) |

Dev DB state on 2026-12-17: schema version 3; businesses "Warung Bu Sari" and "Warung Pak Misran" (real) plus "Kedai Rasa Nusantara" (`demo-biz`, `is_demo = 1`). Demo data seeding is separate from migrations and never runs on startup.

## Backup and restore

Back up before every migration. From the repo root:

- `scripts/backup.sh` — validates the live DB (`scripts/db-check.mjs`), writes `.backups/db-<UTC timestamp>.tar.gz` (never overwrites), verifies the archive by listing and extracting it and running the DB check on the extracted file, writes `.sha256`, and appends to `.backups/history.log`. `DB_PATH` and `BACKUP_DIR` override the defaults.
- `scripts/restore.sh <archive>` or `scripts/restore.sh --latest` — validates the archive (and checksum when present), requires confirmation (interactive `RESTORE` or `CONFIRM_RESTORE=yes`), keeps a safety backup of the current DB as `pre-restore-<ts>.tar.gz`, replaces the DB atomically, re-checks integrity, and logs to `history.log`. Stop the backend before restoring.
- `scripts/db-check.mjs <file>` — standalone SQLite integrity + required-table + schema-version check.

Details and security notes: [SECURITY/BACKUP_AND_RECOVERY.md](SECURITY/BACKUP_AND_RECOVERY.md).

## Production configuration

Not yet established. Minimum when deployed: file permissions 600, directory 700, HTTPS in front, scheduled off-host backups. PostgreSQL is the plan for cloud sync; see [PRODUCT/ROADMAP.md](PRODUCT/ROADMAP.md).

## Known limits

- Single writer, synchronous API; fine for small teams on one server.
- No encryption at rest.
- No automated backup or point-in-time recovery.
- No down-migrations: rollback restores the backup file.
