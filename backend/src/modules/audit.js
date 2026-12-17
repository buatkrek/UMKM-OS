// Audit log read API and onboarding progress.
// Audit history is append-only from the API: there is no update or delete endpoint.
// Only the owner of the business can read its audit log.
import { nowIso } from "../lib/dates.js";
import * as v from "../lib/validate.js";
import { requireBusiness } from "./auth.js";
import { getBusiness } from "../services.js";

function parseDetail(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function registerAuditRoutes(router) {
  router.add(
    "GET",
    "/v1/audit-logs",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const limit = Math.min(Math.max(Number(query.limit) || 50, 1), 200);
      const action = v.str(query.action, "Aksi", { optional: true, max: 60 });
      const before = v.str(query.before, "Sebelum", { optional: true, max: 40 });
      const where = ["a.business_id = ?"];
      const params = [businessId];
      if (action) {
        where.push("a.action = ?");
        params.push(action);
      }
      if (before) {
        where.push("a.created_at < ?");
        params.push(before);
      }
      const rows = db
        .prepare(
          `SELECT a.id, a.action, a.entity_type, a.entity_id, a.detail, a.ip, a.created_at, a.actor_user_id, u.name AS actor_name
           FROM audit_logs a LEFT JOIN users u ON u.id = a.actor_user_id
           WHERE ${where.join(" AND ")}
           ORDER BY a.created_at DESC, a.id DESC
           LIMIT ?`
        )
        .all(...params, limit + 1);
      const hasMore = rows.length > limit;
      const sliced = hasMore ? rows.slice(0, limit) : rows;
      const actions = db.prepare("SELECT DISTINCT action FROM audit_logs WHERE business_id = ? ORDER BY action").all(businessId).map((r) => r.action);
      return {
        body: {
          logs: sliced.map((r) => ({
            id: r.id,
            action: r.action,
            entity_type: r.entity_type,
            entity_id: r.entity_id,
            detail: parseDetail(r.detail),
            ip: r.ip,
            created_at: r.created_at,
            actor: r.actor_user_id ? { id: r.actor_user_id, name: r.actor_name || "-" } : null,
          })),
          has_more: hasMore,
          next_before: hasMore ? sliced[sliced.length - 1].created_at : null,
          actions,
        },
      };
    },
    { roles: ["owner"] }
  );
}

export function registerOnboardingRoutes(router) {
  router.add("GET", "/v1/onboarding", ({ db, session }) => {
    const businessId = requireBusiness(session);
    const one = (sql, ...args) => Number(db.prepare(sql).get(...args).n);
    const products = one("SELECT COUNT(*) AS n FROM products WHERE business_id = ? AND kind = 'product' AND active = 1", businessId);
    const ingredients = one("SELECT COUNT(*) AS n FROM products WHERE business_id = ? AND kind = 'ingredient' AND active = 1", businessId);
    const recipes = one("SELECT COUNT(*) AS n FROM recipes WHERE business_id = ?", businessId);
    const stocked = one(
      `SELECT COUNT(*) AS n FROM products p WHERE p.business_id = ? AND p.kind = 'ingredient' AND p.active = 1
         AND COALESCE((SELECT SUM(m.qty_delta) FROM inventory_movements m WHERE m.product_id = p.id AND m.business_id = p.business_id), 0) > 0`,
      businessId
    );
    const sales = one("SELECT COUNT(*) AS n FROM transactions WHERE business_id = ? AND status = 'completed'", businessId);
    const reportViewed = Boolean(
      db.prepare("SELECT 1 FROM onboarding_events WHERE business_id = ? AND user_id = ? AND event = 'report_viewed'").get(businessId, session.user_id)
    );
    const steps = [
      { key: "business", done: true, count: 1 },
      { key: "product", done: products > 0, count: products },
      { key: "ingredient", done: ingredients > 0, count: ingredients },
      { key: "recipe", done: recipes > 0, count: recipes },
      { key: "stock", done: stocked > 0, count: stocked },
      { key: "sale", done: sales > 0, count: sales },
      { key: "report", done: reportViewed, count: reportViewed ? 1 : 0 },
    ];
    return {
      body: {
        steps,
        completed_count: steps.filter((s) => s.done).length,
        total: steps.length,
        all_done: steps.every((s) => s.done),
        is_demo: Boolean(getBusiness(db, businessId).is_demo),
        role: session.role,
      },
    };
  });

  router.add("POST", "/v1/onboarding/event", ({ db, body, session }) => {
    const businessId = requireBusiness(session);
    const event = v.enumm(body.event, "Peristiwa", ["report_viewed"]);
    db.prepare("INSERT OR IGNORE INTO onboarding_events (business_id, user_id, event, created_at) VALUES (?, ?, ?, ?)").run(businessId, session.user_id, event, nowIso());
    return { body: { ok: true } };
  });
}
