// Validates a UMKM OS SQLite database file (used by backup.sh and restore.sh).
// Usage: node scripts/db-check.mjs <path-to-db>
// Exits 0 only when the file opens, passes PRAGMA integrity_check, and has the expected schema.
import { DatabaseSync } from "node:sqlite";
import { existsSync, statSync } from "node:fs";

const file = process.argv[2];
if (!file) {
  console.error("Usage: node scripts/db-check.mjs <path-to-db>");
  process.exit(2);
}
if (!existsSync(file)) {
  console.error(`Database file not found: ${file}`);
  process.exit(1);
}
if (statSync(file).size < 1024) {
  console.error(`Database file is too small to be valid: ${file}`);
  process.exit(1);
}
let db;
try {
  db = new DatabaseSync(file, { readOnly: true });
  const integrity = db.prepare("PRAGMA integrity_check").all().map((r) => Object.values(r)[0]);
  if (integrity.length !== 1 || integrity[0] !== "ok") {
    console.error(`Integrity check failed: ${integrity.join("; ")}`);
    process.exit(1);
  }
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((r) => r.name);
  for (const required of ["users", "businesses", "business_members", "sessions", "schema_migrations", "transactions", "expenses"]) {
    if (!tables.includes(required)) {
      console.error(`Required table missing: ${required}`);
      process.exit(1);
    }
  }
  const version = Number(Object.values(db.prepare("SELECT MAX(version) AS v FROM schema_migrations").get())[0] || 0);
  const counts = {
    users: Number(Object.values(db.prepare("SELECT COUNT(*) AS n FROM users").get())[0]),
    businesses: Number(Object.values(db.prepare("SELECT COUNT(*) AS n FROM businesses").get())[0]),
    transactions: Number(Object.values(db.prepare("SELECT COUNT(*) AS n FROM transactions").get())[0]),
  };
  console.log(`Database OK: ${file}`);
  console.log(`  Schema version: ${version}; tables: ${tables.length}; users: ${counts.users}; businesses: ${counts.businesses}; transactions: ${counts.transactions}`);
} catch (err) {
  console.error(`Database check failed: ${err.message}`);
  process.exit(1);
} finally {
  try { db?.close(); } catch { /* ignore */ }
}
