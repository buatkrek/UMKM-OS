import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDb } from "./db.js";
import { DEFAULT_DB_PATH } from "./server.js";

const dbPath = process.env.DB_PATH || DEFAULT_DB_PATH;
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
const db = openDb(dbPath);
const rows = db.prepare("SELECT version, name, applied_at FROM schema_migrations ORDER BY version").all();
console.log(`Database: ${dbPath}`);
for (const r of rows) console.log(`  v${r.version} ${r.name} (${r.applied_at})`);
db.close();
