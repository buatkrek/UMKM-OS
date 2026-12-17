import { badRequest } from "../errors.js";
import { addDays, businessDate } from "../lib/dates.js";
import { dateStr } from "../lib/validate.js";
import { getBusiness } from "../services.js";
import { requireBusiness } from "../modules/auth.js";
import { buildAnalyticsReport, metricsFor, parseAnalyticsQuery } from "../services/analyticsService.js";
import { buildAnalyticsWorkbook } from "../services/analyticsExport.js";

export function registerAnalyticsRoutes(router) {
  // Full financial analytics report with period selection and comparison.
  // Query: period=day|week|month|quarter|year|custom, date=YYYY-MM-DD,
  //        from & to (custom), compare=previous|year_ago|custom, from_b & to_b (custom comparison).
  router.add(
    "GET",
    "/v1/analytics/report",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const business = getBusiness(db, businessId);
      const input = parseAnalyticsQuery(query);
      return { body: buildAnalyticsReport(db, businessId, business, input) };
    },
    { roles: ["owner"] }
  );

  // Excel (.xlsx) export of the Analytics report using the exact same filters as the screen.
  // Query: identical to /v1/analytics/report. Owner only. All figures come from the backend.
  router.add(
    "GET",
    "/v1/analytics/export.xlsx",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const business = getBusiness(db, businessId);
      const input = parseAnalyticsQuery(query);
      const { buffer, filename } = buildAnalyticsWorkbook(db, businessId, business, input);
      return {
        __buffer: buffer,
        status: 200,
        headers: {
          "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      };
    },
    { roles: ["owner"] }
  );

  // Financial summary for an explicit date range (inclusive business dates).
  router.add(
    "GET",
    "/v1/analytics/summary",
    ({ db, query, session }) => {
      const businessId = requireBusiness(session);
      const business = getBusiness(db, businessId);
      const today = businessDate(new Date(), business.timezone, business.day_start_hour);
      const to = query.to ? dateStr(query.to, "Tanggal akhir") : today;
      const from = query.from ? dateStr(query.from, "Tanggal awal") : addDays(to, -29);
      if (from > to) throw badRequest("Tanggal awal tidak boleh setelah tanggal akhir.");
      const days = Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000) + 1;
      if (days > 366) throw badRequest("Rentang laporan maksimal 366 hari.");
      return { body: { from, to, currency: business.currency || "IDR", timezone: business.timezone, summary: metricsFor(db, businessId, from, to) } };
    },
    { roles: ["owner"] }
  );
}
