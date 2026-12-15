import { DatabaseSync } from "node:sqlite";
import { migrations } from "./migrations.js";
import { newId } from "./lib/crypto.js";
import { nowIso } from "./lib/dates.js";

export function openDb(path = ":memory:") {
  const db = new DatabaseSync(path);
  db.exec("PRAGMA foreign_keys = ON;");
  db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TEXT NOT NULL);");
  const applied = new Set(db.prepare("SELECT version FROM schema_migrations").all().map((r) => r.version));
  for (const m of migrations) {
    if (applied.has(m.version)) continue;
    db.exec("BEGIN");
    try {
      db.exec(m.sql);
      db.prepare("INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)").run(m.version, m.name, nowIso());
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw new Error(`Migration ${m.version} (${m.name}) failed: ${err.message}`);
    }
  }
  return db;
}

export function tx(db, fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = fn();
    db.exec("COMMIT");
    return result;
  } catch (err) {
    db.exec("ROLLBACK");
    throw err;
  }
}

export function audit(db, { businessId, actorUserId = null, action, entityType, entityId = null, detail = null, ip = null }) {
  db.prepare(
    "INSERT INTO audit_logs (id, business_id, actor_user_id, action, entity_type, entity_id, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  ).run(newId(), businessId, actorUserId, action, entityType, entityId, detail === null ? null : JSON.stringify(detail), ip, nowIso());
}
