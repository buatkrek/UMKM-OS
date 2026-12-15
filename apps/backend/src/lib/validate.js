import { badRequest } from "../errors.js";

export function str(value, name, { min = 1, max = 120, optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  if (typeof value !== "string") throw badRequest(`${name} harus berupa teks.`);
  const v = value.trim();
  if (v.length < min || v.length > max) throw badRequest(`${name} harus ${min}-${max} karakter.`);
  return v;
}

export function int(value, name, { min = 0, max = 1_000_000_000_000, optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n) || !Number.isInteger(n)) throw badRequest(`${name} harus bilangan bulat.`);
  if (n < min || n > max) throw badRequest(`${name} harus di antara ${min} dan ${max}.`);
  return n;
}

export function num(value, name, { min = 0, max = 1_000_000_000, optional = false, gt = null } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  const n = typeof value === "number" ? value : Number(value);
  if (!Number.isFinite(n)) throw badRequest(`${name} harus berupa angka.`);
  if (n < min || n > max) throw badRequest(`${name} harus di antara ${min} dan ${max}.`);
  if (gt !== null && n <= gt) throw badRequest(`${name} harus lebih besar dari ${gt}.`);
  return n;
}

export function enumm(value, name, allowed, { optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  if (!allowed.includes(value)) throw badRequest(`${name} harus salah satu dari: ${allowed.join(", ")}.`);
  return value;
}

export function bool(value, name, { optional = false } = {}) {
  if (value === undefined || value === null) {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  if (typeof value === "boolean") return value;
  if (value === 0 || value === 1) return Boolean(value);
  throw badRequest(`${name} harus benar atau salah.`);
}

export function dateStr(value, name, { optional = false } = {}) {
  if (value === undefined || value === null || value === "") {
    if (optional) return null;
    throw badRequest(`${name} wajib diisi.`);
  }
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw badRequest(`${name} harus berformat YYYY-MM-DD.`);
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) throw badRequest(`${name} bukan tanggal yang valid.`);
  return value;
}

export function phone(value) {
  const v = str(value, "Nomor HP", { min: 8, max: 20 }).replace(/[\s-]/g, "");
  if (!/^(\+62|62|0)8\d{7,13}$/.test(v)) throw badRequest("Nomor HP harus nomor Indonesia, contoh 081234567890.");
  return v;
}

export function object(value, name) {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw badRequest(`${name} harus berupa objek.`);
  return value;
}
