import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadConfig } from "./config/index.js";
import { openDb } from "./db.js";

const { dbPath } = loadConfig();
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
const db = openDb(dbPath);
const rows = db.prepare("SELECT version, name, applied_at FROM schema_migrations ORDER BY version").all();
console.log(`Database: ${dbPath}`);
for (const r of rows) console.log(`  v${r.version} ${r.name} (${r.applied_at})`);
db.close();
