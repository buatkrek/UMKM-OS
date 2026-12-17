// Seed or reset ONLY the isolated demo environment (business "Kedai Rasa Nusantara").
// Usage:
//   node src/seedDemo.js           create the demo environment if it does not exist yet
//   node src/seedDemo.js --reset   rebuild the demo environment (idempotent, deterministic)
// Never touches real businesses or real users. Kept separate from normal migrations and seed.js.
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { openDb } from "./db.js";
import { config } from "./config/index.js";
import { businessDate } from "./lib/dates.js";
import { DEMO, seedDemoData, demoEndDate } from "./services/demoSeed.js";

const args = new Set(process.argv.slice(2));
const reset = args.has("--reset");
const dbPath = process.env.DB_PATH || config.dbPath;
if (dbPath !== ":memory:") mkdirSync(dirname(dbPath), { recursive: true });
const db = openDb(dbPath);
const today = businessDate(new Date(), DEMO.timezone, 0);
const result = seedDemoData(db, { reset, today });
if (!result.created) {
  console.log(`Lingkungan demo sudah ada (${result.business_name}). Pakai --reset untuk membangun ulang data demo.`);
} else {
  console.log(`Data demo ${result.reset ? "dibangun ulang" : "dibuat"}: ${result.business_name} (${result.from} s.d. ${demoEndDate(today)})`);
  console.log(`Akun demo: HP ${result.phone}, PIN ${result.pin}`);
  console.log("Jumlah data:", JSON.stringify(result.counts));
  console.log("Data usaha nyata tidak diubah. Database:", dbPath);
}
db.close();
