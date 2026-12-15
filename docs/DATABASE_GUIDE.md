# DATABASE GUIDE

**Status:** v0.2. SQLite through Node's built-in `node:sqlite`. Design background: [TECHNICAL/DATABASE_DESIGN.md](TECHNICAL/DATABASE_DESIGN.md) (written for v1; this guide is current).

## Technology and location

| Item | Value |
|---|---|
| Engine | SQLite 3.53.4 (bundled with Node 24) |
| Driver | `node:sqlite` `DatabaseSync` (synchronous, single process) |
| Local file | `backend/data/umkm-os.db` (override with `DB_PATH`) |
| Tests | in-memory (`:memory:`), fresh for each test server |
| Seed | `backend/src/seed.js` → `npm run seed` (from `backend/`) |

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

## Backup and restore

Manual tar/copy steps: [SECURITY/BACKUP_AND_RECOVERY.md](SECURITY/BACKUP_AND_RECOVERY.md). From the repo root, `bash scripts/backup.sh` creates a timestamped `.backups/db-<ts>.tar.gz` of `backend/data/umkm-os.db` and verifies the archive. Restore = stop the server, keep the current file under a new name, put the backup in place, restart. Back up before every migration.

## Production configuration

Not yet established. Minimum when deployed: file permissions 600, directory 700, HTTPS in front, scheduled off-host backups. PostgreSQL is the plan for cloud sync; see [PRODUCT/ROADMAP.md](PRODUCT/ROADMAP.md).

## Known limits

- Single writer, synchronous API; fine for small teams on one server.
- No encryption at rest.
- No automated backup or point-in-time recovery.
- No down-migrations: rollback restores the backup file.
