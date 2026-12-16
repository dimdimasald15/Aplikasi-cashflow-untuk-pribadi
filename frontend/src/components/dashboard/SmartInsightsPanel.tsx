"use client";

import { formatIDR, persen } from "@/lib/format";
import type { SmartInsights } from "@/types/transaction";

interface SmartInsightsPanelProps {
  insights: SmartInsights;
}

const MONTH_LABELS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

function formatPeriode(ym: string): string {
  const [year, month] = ym.split("-");
  const monthName = MONTH_LABELS[Number(month) - 1];
  if (!year || !monthName) return ym;
  return `${monthName} ${year}`;
}

export function SmartInsightsPanel({ insights }: SmartInsightsPanelProps) {
  const hasTopCategory = Boolean(insights.top_expense_category);

  const deltaBadgeClass =
    "inline-flex items-center rounded-chip bg-mint-50 px-2.5 py-1 text-[11px] font-semibold text-forest";
  let deltaText = "Stabil (0%) vs bulan lalu";
  if (insights.expense_change_direction === "UP") {
    deltaBadgeClass = "bg-rose-50 text-rose-700 border border-rose-200";
    deltaText = `Naik ${persen(insights.expense_change_percentage / 100)} vs ${formatPeriode(insights.previous_month)}`;
  } else if (insights.expense_change_direction === "DOWN") {
    deltaBadgeClass = "bg-emerald-50 text-emerald-700 border border-emerald-200";
    deltaText = `Turun ${persen(insights.expense_change_percentage / 100)} vs ${formatPeriode(insights.previous_month)}`;
  } else if (insights.expense_change_direction === "NO_PREVIOUS") {
    deltaBadgeClass = "bg-amber-50 text-amber-700 border border-amber-200";
    deltaText = `Belum ada pengeluaran di ${formatPeriode(insights.previous_month)}`;
  }

  let ratioNote = "Belum ada pemasukan di bulan terpilih.";
  if (insights.has_income) {
    if (insights.savings_investment_ratio >= 20) {
      ratioNote = "Sehat (>= 20% dari pemasukan tersisa untuk tabungan/investasi).";
    } else if (insights.savings_investment_ratio >= 0) {
      ratioNote = "Positif, pertimbangkan optimasi agar >= 20%.";
    } else {
      ratioNote = "Defisit: pengeluaran melebihi pemasukan bulan ini.";
    }
  }

  return (
    <section className="rounded-card bg-lime-panel p-6 text-ink">
      <div>
        <h2 className="text-xs font-bold tracking-wider text-forest uppercase">
          → Insight bulan ini
        </h2>
        <p className="mt-1 text-sm text-forest">
          Kesimpulan otomatis berbasis data transaksi{" "}
          {formatPeriode(insights.month)}.
        </p>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="rounded-card bg-canvas px-4 py-3">
          <p className="text-xs font-medium text-muted">
            Pengeluaran Terbesar
          </p>
          {hasTopCategory ? (
            <>
              <p className="mt-1.5 text-lg font-bold text-ink">
                {insights.top_expense_category}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {formatIDR(insights.top_expense_amount)} (
                {persen(insights.top_expense_percentage / 100)} dari total
                expense)
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Belum ada pengeluaran di bulan ini.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <p className="text-xs font-medium text-slate-500">
            Pengeluaran Bulan Ini
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {rupiah(insights.current_month_expense)}
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <span className={deltaBadgeClass}>{deltaText}</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Bulan sebelumnya ({formatPeriode(insights.previous_month)}):{" "}
            {formatIDR(insights.previous_month_expense)}
          </p>
        </div>

        <div className="rounded-card bg-primary-deep p-4 text-on-primary">
          <p className="text-xs font-medium text-on-primary/80">
            Rasio Tabungan &amp; Surplus/Defisit
          </p>
          <p className="mt-1.5 text-2xl font-bold tabular-nums">
            {insights.has_income
              ? persen(insights.savings_investment_ratio / 100)
              : "N/A"}
          </p>
          <p className="mt-1 text-[11px] text-on-primary/80">
            Rumus: (Net Income − Total Expenses) / Net Income
          </p>
          <p className="mt-1 text-xs font-medium">
            Surplus / Defisit:{" "}
            <span className="font-bold tabular-nums">
              {rupiah(insights.current_month_surplus_deficit)}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] tabular-nums text-on-primary/80">
            Net Income: {rupiah(insights.current_month_income)} • Total
            Income: {rupiah(insights.current_month_total_income)}
          </p>
          <p className="mt-1 text-xs text-on-primary/80">{ratioNote}</p>
        </div>
      </div>
    </section>
  );
}
