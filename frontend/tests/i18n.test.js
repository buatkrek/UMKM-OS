// Frontend i18n checks: key parity, key usage, insight codes, and formatters.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import id from "../src/i18n/id.js";
import en from "../src/i18n/en.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND = path.resolve(__dirname, "..");
const BACKEND = path.resolve(FRONTEND, "..", "backend", "src");

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (p.endsWith(".js")) out.push(p);
  }
  return out;
}

test("id and en dictionaries have the same keys and no empty values", () => {
  const idKeys = Object.keys(id).sort();
  const enKeys = Object.keys(en).sort();
  assert.deepEqual(idKeys, enKeys);
  for (const key of idKeys) {
    assert.equal(typeof id[key], "string", `id.${key} must be a string`);
    assert.equal(typeof en[key], "string", `en.${key} must be a string`);
    assert.ok(id[key].trim().length > 0, `id.${key} is empty`);
    assert.ok(en[key].trim().length > 0, `en.${key} is empty`);
  }
  // Every placeholder used in id must also exist in en (and the reverse).
  const holders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
  for (const key of idKeys) {
    assert.deepEqual(holders(id[key]), holders(en[key]), `placeholder mismatch in ${key}`);
  }
});

test("every literal t(\"...\") key and data-i18n key exists in both dictionaries", () => {
  const files = walk(path.join(FRONTEND, "src")).filter((f) => !f.includes(`${path.sep}i18n${path.sep}id.js`) && !f.includes(`${path.sep}i18n${path.sep}en.js`));
  files.push(path.join(FRONTEND, "index.html"));
  const used = new Set();
  for (const file of files) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/\bt\(\s*"([^"]+)"/g)) used.add(m[1]);
    for (const m of src.matchAll(/data-i18n="([^"]+)"/g)) used.add(m[1]);
  }
  assert.ok(used.size > 150, "expected to find translation keys in the frontend source");
  const missingId = [...used].filter((k) => !(k in id));
  const missingEn = [...used].filter((k) => !(k in en));
  assert.deepEqual(missingId, [], "missing Indonesian keys");
  assert.deepEqual(missingEn, [], "missing English keys");
});

test("dynamic key families used by the UI exist", () => {
  for (const p of ["day", "week", "month", "quarter", "year", "custom"]) assert.ok(`analytics.period.${p}` in id, `analytics.period.${p}`);
  for (const c of ["previous", "year_ago", "custom"]) assert.ok(`analytics.compare.${c}` in id, `analytics.compare.${c}`);
  for (const s of ["profile", "appearance", "language", "business", "security"]) assert.ok(`settings.section.${s}` in id, `settings.section.${s}`);
  for (const m of ["light", "dark", "system"]) {
    assert.ok(`appearance.${m}` in id, `appearance.${m}`);
    assert.ok(`appearance.${m}Desc` in id, `appearance.${m}Desc`);
  }
  for (const a of ["brand", "amber", "blue", "rose", "violet", "slate"]) assert.ok(`avatar.${a}` in id, `avatar.${a}`);
  for (const tz of ["tzWib", "tzWita", "tzWit"]) assert.ok(`business.${tz}` in id, `business.${tz}`);
  for (const s of ["stock", "slow_product", "expiring_lot", "slow_ingredient"]) assert.ok(`deadStock.suggest.${s}` in id, `deadStock.suggest.${s}`);
});

test("insight codes and actions from the backend have translations", () => {
  const sources = [
    path.join(BACKEND, "modules", "insights.js"),
    path.join(BACKEND, "services", "analyticsInsights.js"),
  ];
  const codes = new Set();
  const actions = new Set();
  for (const file of sources) {
    const src = readFileSync(file, "utf8");
    for (const m of src.matchAll(/\bcode:\s*"([a-z0-9_]+)"/g)) codes.add(m[1]);
    for (const m of src.matchAll(/\baction_code:\s*"([a-z0-9_]+)"/g)) actions.add(m[1]);
    for (const m of src.matchAll(/actionCode\("[a-z_]+",\s*"([a-z0-9_]+)"\)/g)) actions.add(m[1]);
  }
  assert.ok(codes.size >= 10, `expected insight codes from backend, found ${codes.size}`);
  assert.ok(actions.size >= 5, `expected insight action codes from backend, found ${actions.size}`);
  for (const code of codes) {
    for (const key of [`insights.${code}.title`, `insights.${code}.body`]) {
      assert.ok(key in id, `missing id key ${key}`);
      assert.ok(key in en, `missing en key ${key}`);
    }
  }
  for (const action of actions) {
    assert.ok(`insights.action.${action}` in id, `missing id key insights.action.${action}`);
    assert.ok(`insights.action.${action}` in en, `missing en key insights.action.${action}`);
  }
});
