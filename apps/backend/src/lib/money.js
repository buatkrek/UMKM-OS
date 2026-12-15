// Money is integer rupiah everywhere. Rounding is half-up to the nearest rupiah.
export function roundRupiah(value) {
  if (!Number.isFinite(value)) throw new Error("Angka tidak valid untuk rupiah.");
  return Math.floor(value + 0.5);
}

export function sumRupiah(values) {
  return values.reduce((a, b) => a + b, 0);
}
