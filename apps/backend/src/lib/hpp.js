import { AppError, unprocessable } from "../errors.js";
import { roundRupiah } from "./money.js";

// Unit conversion table. Mass base: gram. Volume base: milliliter. Count units stay as written.
const UNITS = {
  g: { family: "mass", factor: 1 },
  kg: { family: "mass", factor: 1000 },
  ml: { family: "volume", factor: 1 },
  l: { family: "volume", factor: 1000 },
  pcs: { family: "count", factor: 1 },
  buah: { family: "count", factor: 1 },
  porsi: { family: "count", factor: 1 },
  gelas: { family: "count", factor: 1 },
  botol: { family: "count", factor: 1 },
  bungkus: { family: "count", factor: 1 },
  butir: { family: "count", factor: 1 },
  lembar: { family: "count", factor: 1 },
};

export function knownUnits() {
  return Object.keys(UNITS);
}

export function convertQty(qty, fromUnit, toUnit) {
  if (!Number.isFinite(qty) || qty < 0) throw unprocessable("Jumlah tidak valid.");
  const from = UNITS[fromUnit];
  const to = UNITS[toUnit];
  if (!from || !to) throw unprocessable(`Satuan tidak dikenal: ${!from ? fromUnit : toUnit}.`);
  if (from.family !== to.family) throw new AppError(422, "UNIT_MISMATCH", `Satuan ${fromUnit} tidak bisa diubah ke ${toUnit}.`);
  return (qty * from.factor) / to.factor;
}

// HPP per portion = (base ingredient cost x (1 + waste%)) / yield
export function computeRecipeHpp({ items, wastePct = 0, yieldQty = 1 }) {
  if (!Array.isArray(items) || items.length === 0) throw unprocessable("Resep harus berisi minimal satu bahan.");
  if (!Number.isFinite(yieldQty) || yieldQty <= 0) throw unprocessable("Hasil produksi (yield) harus lebih besar dari 0.");
  if (!Number.isFinite(wastePct) || wastePct < 0 || wastePct > 100) throw unprocessable("Persentase waste harus 0-100.");
  let baseCost = 0;
  for (const item of items) {
    if (!Number.isFinite(item.qty) || item.qty <= 0) throw unprocessable("Jumlah bahan harus lebih besar dari 0.");
    if (!Number.isFinite(item.unitCost) || item.unitCost < 0) throw unprocessable("Harga satuan bahan belum diisi atau tidak valid.");
    baseCost += item.qty * item.unitCost;
  }
  const withWaste = baseCost * (1 + wastePct / 100);
  return roundRupiah(withWaste / yieldQty);
}

export function grossProfit(sellingPrice, hpp) {
  return sellingPrice - hpp;
}

export function profitMarginPercent(sellingPrice, hpp) {
  if (!Number.isFinite(sellingPrice) || sellingPrice <= 0) return 0;
  return ((sellingPrice - hpp) / sellingPrice) * 100;
}

// Sale line: unitPrice is snapshot selling price, qty units sold, hpp snapshot per unit.
export function lineTotal(unitPrice, qty) {
  return roundRupiah(unitPrice * qty);
}

export function saleTotals({ items, discountTotal = 0 }) {
  if (!Array.isArray(items) || items.length === 0) throw unprocessable("Penjualan harus berisi minimal satu produk.");
  for (const it of items) {
    if (!Number.isFinite(it.qty) || it.qty <= 0) throw unprocessable("Jumlah produk harus lebih besar dari 0.");
  }
  const subtotal = items.reduce((sum, it) => sum + lineTotal(it.unitPrice, it.qty), 0);
  if (!Number.isFinite(discountTotal) || discountTotal < 0) throw unprocessable("Diskon tidak valid.");
  if (discountTotal > subtotal) throw unprocessable("Diskon tidak boleh lebih besar dari subtotal.");
  return { subtotal, discountTotal, total: subtotal - discountTotal };
}
