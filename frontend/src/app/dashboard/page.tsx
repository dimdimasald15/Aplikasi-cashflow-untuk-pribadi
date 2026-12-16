"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { CsvImportExportBar } from "@/components/CsvImportExportBar";
import { CashflowLineChart } from "@/components/dashboard/CashflowLineChart";
import { CashflowPivotTable } from "@/components/dashboard/CashflowPivotTable";
import { ExpenseDonutChart } from "@/components/dashboard/ExpenseDonutChart";
import { InitialBalanceCard } from "@/components/dashboard/InitialBalanceCard";
import { SmartInsightsPanel } from "@/components/dashboard/SmartInsightsPanel";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { rupiah } from "@/lib/format";
import {
  TRANSACTION_TYPES,
  type Category,
  type DashboardAnalyticsResponse,
} from "@/types/transaction";

interface CategoriesResponse {
  categories: Category[];
}

function BalanceStatChip({
  label,
  value,
  className = "",
}: {
  label: string;
  value: number;
  className?: string;
}) {
  return (
    <div className={`rounded-card bg-canvas px-4 py-3 ${className}`}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-ink">
        {rupiah(value)}
      </p>
    </div>
  );
}

function BalanceBand({
  saldoKas,
  totalIncome,
  totalExpenses,
  investment,
}: {
  saldoKas: number;
  totalIncome: number;
  totalExpenses: number;
  investment: number;
}) {
  return (
    <section
      aria-label="Ringkasan saldo"
      className="-mx-3 -mt-6 bg-linear-to-r from-forest to-primary px-3 py-8 text-on-primary sm:-mx-6 sm:-mt-8 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <p className="text-xs font-bold tracking-wider text-on-primary uppercase">
        Saldo Kas
      </p>
      <p className="mt-2 text-[40px] leading-[1.15] font-bold tabular-nums">
        {rupiah(saldoKas)}
      </p>
      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-3 lg:gap-4">
        <BalanceStatChip label="Total Income" value={totalIncome} />
        <BalanceStatChip label="Total Expenses" value={totalExpenses} />
        <BalanceStatChip
          label="Investment"
          value={investment}
          className="col-span-2 lg:col-span-1"
        />
      </div>
    </section>
  );
}

export default function DashboardPage() {
  const { user, syncedProfile, syncError, refreshSync } = useAuth();
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedMonthNum, setSelectedMonthNum] = useState<number | null>(null);

  const [analytics, setAnalytics] =
    useState<DashboardAnalyticsResponse | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const effectiveYear = selectedYear ?? analytics?.year;
  const effectiveMonthNum =
    selectedMonthNum ??
    (analytics?.month ? Number(analytics.month.split("-")[1]) : undefined);

  const analyticsPath =
    selectedYear !== null && selectedMonthNum !== null
      ? `/api/v1/dashboard/analytics?year=${selectedYear}&month=${selectedYear}-${String(selectedMonthNum).padStart(2, "0")}`
      : selectedYear !== null
        ? `/api/v1/dashboard/analytics?year=${selectedYear}`
        : "/api/v1/dashboard/analytics";

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    const analyticsRes =
      await apiFetch<DashboardAnalyticsResponse>(analyticsPath);
    setAnalytics(analyticsRes);
  }, [user, analyticsPath]);

  useEffect(() => {
    let active = true;

    async function loadCategories() {
      if (!user) return;
      try {
        const catRes = await apiFetch<CategoriesResponse>("/api/v1/categories");
        if (active) {
          setCategories(catRes.categories ?? []);
        }
      } catch {
        // category summary failure will be reflected via analytics error if global
      }
    }

    loadCategories();
    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    let active = true;

    async function init() {
      if (!user) return;
      try {
        setLoading(true);
        setError(null);
        const analyticsRes =
          await apiFetch<DashboardAnalyticsResponse>(analyticsPath);
        if (active) {
          setAnalytics(analyticsRes);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat analitik dashboard."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    init();
    return () => {
      active = false;
    };
  }, [user, analyticsPath]);

  const displayYear = effectiveYear ?? 2026;
  const displayMonthNum = effectiveMonthNum ?? 1;
  const availableYears =
    analytics?.available_years && analytics.available_years.length > 0
      ? analytics.available_years
      : [displayYear];

  const monthIndex = displayMonthNum - 1;
  const saldoKas = analytics?.pivot_table.saldo_monthly[monthIndex] ?? 0;
  const investmentBulanIni =
    analytics?.pivot_table.groups.find((g) => g.type === "INVESTMENT")
      ?.monthly_totals[monthIndex] ?? 0;

  return (
    <ProtectedRoute>
      <AppShell wide>
        <div className="space-y-6">
          {!loading && analytics && (
            <BalanceBand
              saldoKas={saldoKas}
              totalIncome={analytics.insights.current_month_total_income}
              totalExpenses={analytics.insights.current_month_expense}
              investment={investmentBulanIni}
            />
          )}

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <h1 className="text-[28px] leading-[1.25] font-bold text-ink">
                Selamat Datang{user?.email ? `, ${user.email}` : ""}
              </h1>
              <p className="mt-1 text-base text-body">
                Pantau tren cashflow tahunan, rincian pivot 5 klasifikasi,
                proporsi pengeluaran bulanan, serta impor/ekspor CSV.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex min-h-11 items-center gap-1.5 rounded-ctrl border border-hairline-strong bg-canvas px-3 focus-within:ring-2 focus-within:ring-primary">
                <label
                  htmlFor="dashboard-year"
                  className="text-xs font-medium text-muted"
                >
                  Tahun
                </label>
                <select
                  id="dashboard-year"
                  value={displayYear}
                  onChange={(e) => {
                    const nextYear = Number(e.target.value);
                    setSelectedYear(nextYear);
                    if (selectedMonthNum === null) {
                      setSelectedMonthNum(displayMonthNum);
                    }
                  }}
                  className="bg-transparent text-sm font-bold text-ink focus:outline-none"
                >
                  {availableYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>

              <CsvImportExportBar
                year={displayYear}
                onImported={loadDashboard}
              />

              <Link
                href="/transactions"
                className="inline-flex min-h-11 items-center justify-center rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary active:bg-forest"
              >
                Kelola Transaksi
              </Link>
              <Link
                href="/decision"
                className="inline-flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                SPK Belanja
              </Link>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {loading || !analytics ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">
              Memuat visualisasi cashflow...
            </div>
          ) : (
            <>
              <InitialBalanceCard
                currentBalance={analytics.pivot_table.initial_balance}
                onUpdated={loadDashboard}
              />

              <SmartInsightsPanel insights={analytics.insights} />

              <div className="grid items-stretch gap-6 lg:grid-cols-3">
                <div className="flex min-w-0 lg:col-span-2">
                  <CashflowLineChart
                    year={analytics.year}
                    data={analytics.line_series}
                  />
                </div>

                <ExpenseDonutChart
                  donut={analytics.expense_donut}
                  selectedYear={displayYear}
                  selectedMonthNumber={displayMonthNum}
                  availableYears={availableYears}
                  onChangeYear={(yr) => {
                    setSelectedYear(yr);
                    if (selectedMonthNum === null) {
                      setSelectedMonthNum(displayMonthNum);
                    }
                  }}
                  onChangeMonthNumber={(m) => {
                    setSelectedMonthNum(m);
                    if (selectedYear === null) {
                      setSelectedYear(displayYear);
                    }
                  }}
                />
              </div>

              <CashflowPivotTable pivot={analytics.pivot_table} />
            </>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status Profil User (Firestore Sync)
              </h2>
              {syncedProfile ? (
                <dl className="mt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">UID</dt>
                    <dd className="truncate font-mono text-slate-800">
                      {syncedProfile.uid}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Email</dt>
                    <dd className="text-slate-900">{syncedProfile.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-slate-500">Terdaftar</dt>
                    <dd className="text-slate-700">
                      {new Date(syncedProfile.created_at).toLocaleString(
                        "id-ID"
                      )}
                    </dd>
                  </div>
                </dl>
              ) : syncError ? (
                <div className="mt-3 space-y-2">
                  <p className="text-xs text-red-600">{syncError}</p>
                  <button
                    type="button"
                    onClick={refreshSync}
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Coba Sinkronisasi Ulang
                  </button>
                </div>
              ) : (
                <p className="mt-3 text-xs text-slate-500">
                  Menyinkronkan profil dengan backend...
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Ringkasan Kategori (5 Tipe)
                </h2>
                <Link
                  href="/categories"
                  className="text-xs font-semibold text-blue-600 hover:text-blue-700"
                >
                  Kelola Kategori
                </Link>
              </div>
              <ul className="mt-3 space-y-1.5">
                {TRANSACTION_TYPES.map((t) => {
                  const count = categories.filter(
                    (c) => c.type === t.value
                  ).length;
                  return (
                    <li
                      key={t.value}
                      className="flex items-center justify-between text-xs"
                    >
                      <span
                        className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${t.badgeClass}`}
                      >
                        {t.label}
                      </span>
                      <span className="font-medium text-slate-600">
                        {count} kategori
                      </span>
                    </li>
                  );
                })}
              </ul>
            </section>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
