// Rule-based analytics insights. Every number comes from the database.
// Each card carries `code`, `action_code` and `params` so the frontend can render the text
// in Indonesian or English; `title` / `body` keep an Indonesian fallback for API consumers.
const rupiah = (n) => "Rp " + Math.round(n).toLocaleString("id-ID");

export function buildAnalyticsInsights({ a, b, changes, daily, top_products }) {
  const cards = [];
  const add = (c) => cards.push({ id: c.code, type: "analytics", ...c });

  if (a.is_empty) {
    add({
      code: "empty_period",
      action_code: "record_or_change_period",
      severity: "info",
      params: {},
      title: "Belum ada data di periode ini",
      body: "Tidak ada penjualan atau pengeluaran tercatat pada periode ini. Catat transaksi atau pilih periode lain.",
      suggested_action: "Catat penjualan dan pengeluaran, atau ganti periode laporan.",
    });
    return cards;
  }

  if (b && changes) {
    const hasBaseline = b.transaction_count > 0 || b.operating_expenses > 0;
    if (hasBaseline) {
      const p = changes.net_profit;
      if (p.direction === "flat") {
        add({
          code: "profit_flat",
          action_code: "check_best_expense",
          severity: "info",
          params: { amount: a.net_profit },
          title: `Laba bersih sama dengan pembanding: ${rupiah(a.net_profit)}`,
          body: `Laba bersih periode ini ${rupiah(a.net_profit)}, sama dengan periode pembanding.`,
          suggested_action: "Periksa produk terbaik dan pengeluaran terbesar untuk mencari peluang tambahan.",
        });
      } else if (p.pct !== null) {
        add({
          code: p.direction === "up" ? "profit_up" : "profit_down",
          action_code: p.direction === "up" ? "check_best_products" : "check_expenses_and_products",
          severity: p.direction === "down" ? "warning" : "info",
          params: { pct: Math.abs(p.pct), a: a.net_profit, b: b.net_profit },
          title: `Laba bersih ${p.direction === "up" ? "naik" : "turun"} ${Math.abs(p.pct)}% dibanding pembanding`,
          body: `Periode ini ${rupiah(a.net_profit)}, pembanding ${rupiah(b.net_profit)}.`,
          suggested_action:
            p.direction === "down"
              ? "Buka rincian pengeluaran dan produk untuk melihat penyebab penurunan."
              : "Lihat produk paling menguntungkan dan pastikan stoknya cukup.",
        });
      } else {
        add({
          code: p.direction === "up" ? "profit_up_amount" : "profit_down_amount",
          action_code: "compare_periods",
          severity: p.direction === "down" ? "warning" : "info",
          params: { a: a.net_profit, b: b.net_profit, delta: Math.abs(p.delta) },
          title: `Laba bersih ${p.direction === "up" ? "naik" : "turun"} ${rupiah(Math.abs(p.delta))} dibanding pembanding`,
          body: `Periode ini ${rupiah(a.net_profit)}, pembanding ${rupiah(b.net_profit)}. Pembanding belum punya laba positif, jadi persentase tidak dihitung.`,
          suggested_action: "Bandingkan jumlah transaksi dan pengeluaran kedua periode.",
        });
      }

      if (
        a.revenue > b.revenue &&
        a.profit_margin_pct !== null &&
        b.profit_margin_pct !== null &&
        a.profit_margin_pct < b.profit_margin_pct
      ) {
        add({
          code: "revenue_up_margin_down",
          action_code: "check_discount_cost",
          severity: "warning",
          params: {
            revenue_pct: changes.revenue.pct,
            margin_a: a.profit_margin_pct,
            margin_b: b.profit_margin_pct,
            margin_delta_pp: Math.round((b.profit_margin_pct - a.profit_margin_pct) * 10) / 10,
          },
          title: `Omzet naik, tetapi margin laba turun ${Math.round((b.profit_margin_pct - a.profit_margin_pct) * 10) / 10} poin`,
          body: `Omzet ${rupiah(a.revenue)} naik ${changes.revenue.pct === null ? rupiah(a.revenue - b.revenue) : changes.revenue.pct + "%"}, margin laba ${a.profit_margin_pct}% dari ${b.profit_margin_pct}%.`,
          suggested_action: "Periksa diskon, harga jual, dan kenaikan harga bahan.",
        });
      }

      if (b.operating_expenses > 0 && a.operating_expenses > b.operating_expenses * 1.2) {
        const pct = Math.round(((a.operating_expenses - b.operating_expenses) / b.operating_expenses) * 100);
        add({
          code: "expense_rise",
          action_code: "check_expense_categories",
          severity: "warning",
          params: { pct, a: a.operating_expenses, b: b.operating_expenses },
          title: `Pengeluaran naik ${pct}% dibanding pembanding`,
          body: `Periode ini ${rupiah(a.operating_expenses)}, pembanding ${rupiah(b.operating_expenses)}.`,
          suggested_action: "Buka pengeluaran per kategori dan periksa pos terbesar.",
        });
      }
    } else {
      add({
        code: "no_baseline",
        action_code: "change_comparison",
        severity: "info",
        params: {},
        title: "Belum ada data pembanding",
        body: "Periode pembanding belum punya penjualan atau pengeluaran tercatat, jadi persentase perubahan belum bisa dihitung.",
        suggested_action: "Pilih pembanding lain atau cek kembali periode pembanding.",
      });
    }
  }

  if (a.net_profit < 0) {
    add({
      code: "net_loss",
      action_code: "check_price_expense",
      severity: "alert",
      params: { amount: Math.abs(a.net_profit), revenue: a.revenue, cogs: a.cogs, operating_expenses: a.operating_expenses },
      title: `Laba bersih periode ini minus ${rupiah(Math.abs(a.net_profit))}`,
      body: `Omzet ${rupiah(a.revenue)}, HPP ${rupiah(a.cogs)}, pengeluaran ${rupiah(a.operating_expenses)}.`,
      suggested_action: "Periksa harga jual, porsi, dan pengeluaran terbesar.",
    });
  }

  const dataDays = daily.filter((d) => d.transactions > 0);
  if (dataDays.length >= 2) {
    const sorted = [...dataDays].sort((x, y) => y.net_profit - x.net_profit || x.date.localeCompare(y.date));
    const best = sorted[0];
    const worst = sorted[sorted.length - 1];
    add({
      code: "best_day",
      action_code: "prepare_stock",
      severity: "info",
      params: { date: best.date, amount: best.net_profit, revenue: best.revenue, transactions: best.transactions },
      title: `Hari dengan laba bersih tertinggi: ${best.date} (${rupiah(best.net_profit)})`,
      body: `Omzet ${rupiah(best.revenue)} dari ${best.transactions} transaksi.`,
      suggested_action: "Lihat produk yang terjual di hari itu dan siapkan stok untuk hari ramai berikutnya.",
    });
    if (worst.date !== best.date) {
      add({
        code: "worst_day",
        action_code: "check_expense_sales_day",
        severity: worst.net_profit < 0 ? "warning" : "info",
        params: { date: worst.date, amount: worst.net_profit, revenue: worst.revenue, transactions: worst.transactions },
        title: `Hari dengan laba bersih terendah: ${worst.date} (${rupiah(worst.net_profit)})`,
        body: `Omzet ${rupiah(worst.revenue)} dari ${worst.transactions} transaksi. Pembanding di sini hanya hari yang ada transaksinya.`,
        suggested_action: "Periksa apakah ada pengeluaran besar atau penjualan sepi di hari itu.",
      });
    }
  }

  if (top_products.length > 0 && top_products[0].gross_profit > 0) {
    const top = top_products[0];
    add({
      code: "top_product",
      action_code: "keep_stock",
      severity: "info",
      params: { name: top.name, amount: top.gross_profit, qty: top.qty_sold, profit: top.gross_profit },
      title: `Produk paling menguntungkan: ${top.name} (${rupiah(top.gross_profit)})`,
      body: `Terjual ${top.qty_sold}, omzet ${rupiah(top.revenue)}, laba kotor ${rupiah(top.gross_profit)}. HPP memakai harga saat penjualan.`,
      suggested_action: `Pastikan bahan untuk ${top.name} tersedia di jam ramai.`,
    });
  }

  return cards;
}
