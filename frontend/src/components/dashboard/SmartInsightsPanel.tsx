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

  let deltaBadgeClass = "bg-slate-100 text-slate-700";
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

  let ratioClass = "text-slate-900";
  let ratioNote = "Belum ada pemasukan di bulan terpilih.";
  if (insights.has_income) {
    if (insights.savings_investment_ratio >= 20) {
      ratioClass = "text-emerald-700";
      ratioNote = "Sehat (>= 20% dari pemasukan tersisa untuk tabungan/investasi).";
    } else if (insights.savings_investment_ratio >= 0) {
      ratioClass = "text-amber-700";
      ratioNote = "Positif, pertimbangkan optimasi agar >= 20%.";
    } else {
      ratioClass = "text-rose-700";
      ratioNote = "Defisit: pengeluaran melebihi pemasukan bulan ini.";
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
            Smart Insights ({insights.month})
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Kesimpulan otomatis berbasis data transaksi bulan berjalan.
          </p>
        </div>
      </div>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <p className="text-xs font-medium text-slate-500">
            Pengeluaran Terbesar
          </p>
          {hasTopCategory ? (
            <>
              <p className="mt-1.5 text-lg font-bold text-slate-900">
                {insights.top_expense_category}
              </p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {formatIDR(insights.top_expense_amount)} (
                {persen(insights.top_expense_percentage / 100)} dari total
                expense)
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-slate-400">
              Belum ada pengeluaran di bulan ini.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <p className="text-xs font-medium text-slate-500">
            Pengeluaran Bulan Ini
          </p>
          <p className="mt-1.5 text-lg font-bold text-slate-900">
            {formatIDR(insights.current_month_expense)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${deltaBadgeClass}`}
            >
              {deltaText}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Bulan sebelumnya ({formatPeriode(insights.previous_month)}):{" "}
            {formatIDR(insights.previous_month_expense)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4">
          <p className="text-xs font-medium text-slate-500">
            Rasio Tabungan &amp; Surplus/Defisit
          </p>
          <p className={`mt-1.5 text-lg font-bold ${ratioClass}`}>
            {insights.has_income
              ? persen(insights.savings_investment_ratio / 100)
              : "N/A"}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Rumus: (Net Income − Total Expenses) / Net Income
          </p>
          <p className="mt-1 text-xs font-medium text-slate-700">
            Surplus / Defisit:{" "}
            <span
              className={
                insights.current_month_surplus_deficit < 0
                  ? "text-rose-600"
                  : "text-emerald-700"
              }
            >
              {formatIDR(insights.current_month_surplus_deficit)}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Net Income: {formatIDR(insights.current_month_income)} • Total
            Income: {formatIDR(insights.current_month_total_income)}
          </p>
          <p className="mt-1 text-xs text-slate-600">{ratioNote}</p>
        </div>
      </div>
    </section>
  );
}
