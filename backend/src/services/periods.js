// Reporting period and comparison ranges. Pure functions, UTC date math on YYYY-MM-DD.
// Incomplete periods (for example the current month so far) are compared with the same
// elapsed window of the reference period, never with a full reference period.
import { badRequest } from "../errors.js";
import { addDays } from "../lib/dates.js";
import { dateStr, enumm } from "../lib/validate.js";

export const PERIODS = ["day", "week", "month", "quarter", "year", "custom"];
export const COMPARISONS = ["previous", "year_ago", "custom"];

function pad(n) {
  return String(n).padStart(2, "0");
}
function ymd(y, m, d) {
  return `${String(y).padStart(4, "0")}-${pad(m)}-${pad(d)}`;
}
function parts(date) {
  const [y, m, d] = date.split("-").map(Number);
  return { y, m, d };
}
function daysInMonth(y, m) {
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
function clampDate(y, m, d) {
  return ymd(y, m, Math.min(d, daysInMonth(y, m)));
}
function shiftYears(date, years) {
  const { y, m, d } = parts(date);
  return clampDate(y + years, m, d);
}
function diffDays(from, to) {
  return Math.round((new Date(`${to}T00:00:00Z`) - new Date(`${from}T00:00:00Z`)) / 86400000);
}
export function countDays(range) {
  return diffDays(range.from, range.to) + 1;
}
// ISO week starts on Monday.
function startOfWeek(date) {
  const dow = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return addDays(date, -dow);
}

function previousWindow(a, period) {
  if (period === "day") {
    const prev = addDays(a.from, -1);
    return { from: prev, to: prev };
  }
  if (period === "week") return { from: addDays(a.from, -7), to: addDays(a.to, -7) };
  if (period === "month") {
    const f = parts(a.from);
    const t = parts(a.to);
    let py = f.y;
    let pm = f.m - 1;
    if (pm < 1) {
      pm = 12;
      py -= 1;
    }
    return { from: ymd(py, pm, 1), to: clampDate(py, pm, t.d) };
  }
  if (period === "quarter" || period === "year") {
    const f = parts(a.from);
    let from;
    let maxTo;
    let naturalEnd;
    if (period === "quarter") {
      const em = Math.ceil(f.m / 3) * 3;
      naturalEnd = ymd(f.y, em, daysInMonth(f.y, em));
      let sy = f.y;
      let sm = f.m - 3;
      while (sm < 1) {
        sm += 12;
        sy -= 1;
      }
      const prevEndMonth = sm + 2;
      from = ymd(sy, sm, 1);
      maxTo = ymd(sy, prevEndMonth, daysInMonth(sy, prevEndMonth));
    } else {
      naturalEnd = ymd(f.y, 12, 31);
      from = ymd(f.y - 1, 1, 1);
      maxTo = ymd(f.y - 1, 12, 31);
    }
    // A complete period compares with the complete previous period.
    // An incomplete (current) period compares with the same elapsed number of days.
    if (a.to >= naturalEnd) return { from, to: maxTo };
    const elapsedEnd = addDays(from, countDays(a) - 1);
    return { from, to: elapsedEnd > maxTo ? maxTo : elapsedEnd };
  }
  // custom: the same number of days directly before the range.
  const to = addDays(a.from, -1);
  return { from: addDays(to, -(countDays(a) - 1)), to };
}

function yearAgoWindow(a, period) {
  if (period === "week") return { from: addDays(a.from, -364), to: addDays(a.to, -364) };
  return { from: shiftYears(a.from, -1), to: shiftYears(a.to, -1) };
}

function periodWindow(period, anchor, today, from, to) {
  if (period === "custom") {
    const f = dateStr(from, "Tanggal awal");
    const t = dateStr(to, "Tanggal akhir");
    if (f > t) throw badRequest("Tanggal awal tidak boleh setelah tanggal akhir.");
    if (countDays({ from: f, to: t }) > 366) throw badRequest("Rentang laporan maksimal 366 hari.");
    return { from: f, to: t };
  }
  const { y, m } = parts(anchor);
  if (period === "day") return { from: anchor, to: anchor };
  if (period === "week") {
    const start = startOfWeek(anchor);
    const end = addDays(start, 6);
    return { from: start, to: end > today ? today : end };
  }
  if (period === "month") {
    const end = ymd(y, m, daysInMonth(y, m));
    return { from: ymd(y, m, 1), to: end > today ? today : end };
  }
  if (period === "quarter") {
    const q = Math.floor((m - 1) / 3);
    const sm = q * 3 + 1;
    const em = sm + 2;
    const end = ymd(y, em, daysInMonth(y, em));
    return { from: ymd(y, sm, 1), to: end > today ? today : end };
  }
  if (period === "year") {
    const end = ymd(y, 12, 31);
    return { from: ymd(y, 1, 1), to: end > today ? today : end };
  }
  throw badRequest("Periode tidak dikenal.");
}

// input: { period, date, from, to, compare, from_b, to_b }
export function resolvePeriods(input, today) {
  const period = enumm(input.period || "month", "Periode", PERIODS);
  const comparison = enumm(input.compare || "previous", "Pembanding", COMPARISONS);
  let anchor = input.date ? dateStr(input.date, "Tanggal acuan") : today;
  if (anchor > today) anchor = today;
  const a = periodWindow(period, anchor, today, input.from, input.to);
  let b = null;
  if (comparison === "previous") b = previousWindow(a, period);
  else if (comparison === "year_ago") b = yearAgoWindow(a, period);
  else if (comparison === "custom") {
    const f = dateStr(input.from_b, "Tanggal awal pembanding");
    const t = dateStr(input.to_b, "Tanggal akhir pembanding");
    if (f > t) throw badRequest("Tanggal awal pembanding tidak boleh setelah tanggal akhir pembanding.");
    if (countDays({ from: f, to: t }) > 366) throw badRequest("Rentang pembanding maksimal 366 hari.");
    b = { from: f, to: t };
  }
  return {
    period,
    comparison,
    anchor,
    period_a: { ...a, days: countDays(a) },
    period_b: b ? { ...b, days: countDays(b) } : null,
  };
}
