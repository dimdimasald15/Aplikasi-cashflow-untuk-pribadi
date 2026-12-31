"use client";

import { persen, rupiah } from "@/lib/format";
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

  let deltaBadgeClass = "bg-canvas-soft text-ink border border-hairline-strong";
  let deltaText = "Stabil (0%) vs bulan lalu";
  if (insights.expense_change_direction === "UP") {
    deltaBadgeClass = "bg-canvas-soft text-ink border border-hairline-strong";
    deltaText = `Naik ${persen(insights.expense_change_percentage / 100)} vs ${formatPeriode(insights.previous_month)}`;
  } else if (insights.expense_change_direction === "DOWN") {
    deltaBadgeClass = "bg-mint-50 text-forest";
    deltaText = `Turun ${persen(insights.expense_change_percentage / 100)} vs ${formatPeriode(insights.previous_month)}`;
  } else if (insights.expense_change_direction === "NO_PREVIOUS") {
    deltaBadgeClass = "bg-canvas-soft text-ink border border-hairline-strong";
    deltaText = `Belum ada pengeluaran di ${formatPeriode(insights.previous_month)}`;
  }

  let ratioNote = "Belum ada pemasukan di bulan terpilih.";
  let ratioStatusClass = "bg-canvas-soft text-ink border border-hairline-strong";
  if (insights.has_income) {
    if (insights.savings_investment_ratio >= 20) {
      ratioStatusClass = "bg-mint-50 text-forest";
      ratioNote = "Sehat (>= 20% dari pemasukan tersisa untuk tabungan/investasi).";
    } else if (insights.savings_investment_ratio >= 0) {
      ratioStatusClass = "bg-canvas-soft text-ink border border-hairline-strong";
      ratioNote = "Positif, pertimbangkan optimasi agar >= 20%.";
    } else {
      ratioStatusClass = "bg-canvas-soft text-ink border border-hairline-strong";
      ratioNote = "Defisit: pengeluaran melebihi pemasukan bulan ini.";
    }
  }

  return (
    <section aria-label="Insight bulan ini" className="rounded-card bg-lime-panel p-5 text-ink sm:p-6">
      <p className="text-base font-bold text-forest">
        → Insight bulan ini <span className="font-medium text-body">({insights.month})</span>
      </p>
      <p className="mt-0.5 text-sm text-body">
        Kesimpulan otomatis berbasis data transaksi bulan berjalan.
      </p>

      <div className="mt-4 grid gap-4 md:grid-cols-3">
        <div className="min-w-0 rounded-card bg-canvas px-4 py-3">
          <p className="text-xs font-medium text-muted">
            Pengeluaran Terbesar
          </p>
          {hasTopCategory ? (
            <>
              <p className="mt-1.5 text-lg font-bold wrap-anywhere text-ink">
                {insights.top_expense_category}
              </p>
              <p className="mt-1 text-xs font-medium text-body">
                {rupiah(insights.top_expense_amount)} (
                {persen(insights.top_expense_percentage / 100)} dari total
                pengeluaran)
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted">
              Belum ada pengeluaran di bulan ini.
            </p>
          )}
        </div>

        <div className="min-w-0 rounded-card bg-canvas px-4 py-3">
          <p className="text-xs font-medium text-muted">
            Pengeluaran Bulan Ini
          </p>
          <p className="mt-1.5 text-lg font-bold wrap-anywhere tabular-nums text-ink">
            {rupiah(insights.current_month_expense)}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex rounded-chip px-2 py-0.5 text-[11px] font-semibold ${deltaBadgeClass}`}
            >
              {deltaText}
            </span>
          </div>
          <p className="mt-1 text-[11px] text-muted">
            Bulan sebelumnya ({formatPeriode(insights.previous_month)}):{" "}
            {rupiah(insights.previous_month_expense)}
          </p>
        </div>

        <div className="min-w-0 rounded-card bg-primary-deep px-4 py-3 text-on-primary">
          <p className="text-xs font-medium text-on-primary">
            Rasio Tabungan &amp; Surplus/Defisit
          </p>
          <p className="mt-1.5 text-2xl leading-tight font-bold tabular-nums text-on-primary">
            {insights.has_income
              ? persen(insights.savings_investment_ratio / 100)
              : "N/A"}
          </p>
          <p className="mt-1 text-[11px] text-on-primary">
            Rumus: (Net Income − Total Expenses) / Net Income
          </p>
          <p className="mt-2 text-xs font-medium text-on-primary">
            Surplus / Defisit:{" "}
            <span className="font-bold tabular-nums text-on-primary">
              {rupiah(insights.current_month_surplus_deficit)}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-on-primary">
            Net Income: {rupiah(insights.current_month_income)} • Total
            Income: {rupiah(insights.current_month_total_income)}
          </p>
          <p className="mt-2">
            <span className={`inline-flex rounded-chip px-2 py-0.5 text-[11px] font-semibold ${ratioStatusClass}`}>
              {insights.has_income
                ? insights.savings_investment_ratio >= 20
                  ? "Sehat"
                  : insights.savings_investment_ratio >= 0
                    ? "Positif"
                    : "Defisit"
                : "Belum ada pemasukan"}
            </span>
          </p>
          <p className="mt-1 text-xs text-on-primary">{ratioNote}</p>
        </div>
      </div>
    </section>
  );
}
