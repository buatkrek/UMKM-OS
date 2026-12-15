# DATABASE GUIDE

**Status:** v0.1. SQLite through Node's built-in `node:sqlite`. Design: [TECHNICAL/DATABASE_DESIGN.md](TECHNICAL/DATABASE_DESIGN.md).

## Technology and location

| Item | Value |
|---|---|
| Engine | SQLite 3.53.4 (bundled with Node 24) |
| Driver | `node:sqlite` `DatabaseSync` (synchronous, single process) |
| Local file | `apps/backend/data/umkm-os.db` (override with `DB_PATH`) |
| Tests | in-memory (`:memory:`), fresh for each test server |
| Seed | `apps/backend/src/seed.js` -> `npm run seed` |

The `data/` directory and `*.db` files are in `.gitignore`. Never commit a database file.

## Schema and migrations

- Schema is defined only in `apps/backend/src/migrations.js` as an ordered list. Version 1 is `initial_schema` (tables listed in DATABASE_DESIGN.md).
- On startup, `openDb()` creates `schema_migrations` if missing and applies pending migrations, each inside a transaction. A failure rolls back and stops startup.
- CLI: `npm run migrate` applies pending migrations and prints the applied list.

### Adding a migration

1. Back up the database (see SECURITY/BACKUP_AND_RECOVERY.md).
2. Append `{ version: N+1, name, sql }` to `migrations`. Never edit an applied migration.
3. Use additive SQL only (`CREATE TABLE`, `ALTER TABLE ADD COLUMN`, `CREATE INDEX`). No `DROP`, no `TRUNCATE`.
4. Test: copy the DB file, run `DB_PATH=<copy> npm run migrate`, run `npm test`, check the app.

## Seed data

`npm run seed` creates, only when `users` is empty:

- Owner "Bu Sari" (phone `081234567890`, PIN `1234`), business "Warung Bu Sari", outlet "Outlet Utama".
- 10 ingredients, 6 menu products, 4 recipes, stock purchases (some with expiry dates), 6 sales across three days (including one unpaid), 2 expenses.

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
```

## Backup and restore

Manual tar/copy steps: [SECURITY/BACKUP_AND_RECOVERY.md](SECURITY/BACKUP_AND_RECOVERY.md). Restore = stop server, keep the old file under a new name, put the backup in place, restart.

## Production configuration

Not yet established. Minimum when deployed: file permissions 600, directory 700, HTTPS in front, scheduled off-host backups. PostgreSQL is the plan for cloud sync; see [ROADMAP](PRODUCT/ROADMAP.md).

## Known limits

- Single writer, synchronous API; fine for small teams on one server.
- No encryption at rest.
- No automated backup or point-in-time recovery.
