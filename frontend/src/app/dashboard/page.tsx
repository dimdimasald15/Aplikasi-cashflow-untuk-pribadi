"use client";

import Link from "next/link";
import { profileView } from "@/lib/profile";
import { useCallback, useEffect, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { CsvImportExportBar } from "@/components/CsvImportExportBar";
import { LoadError } from "@/components/LoadError";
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
    <div className={`min-w-0 rounded-card bg-canvas px-4 py-3 ${className}`}>
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-1 text-xl font-bold wrap-anywhere tabular-nums text-ink sm:text-2xl">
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
      className="-mx-3 -mt-6 bg-linear-to-r from-band-from to-band-to px-3 py-8 text-on-band sm:-mx-6 sm:-mt-8 sm:px-6 lg:-mx-8 lg:px-8"
    >
      <p className="text-xs font-bold tracking-wider text-on-band uppercase">
        Saldo Kas
      </p>
      <p className="mt-2 text-[40px] leading-[1.15] font-bold wrap-anywhere tabular-nums">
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
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState<string | null>(null);
  const [categoriesAttempt, setCategoriesAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [analyticsAttempt, setAnalyticsAttempt] = useState(0);

  const greetingName = profileView(user, syncedProfile).name;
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
        setCategoriesLoading(true);
        setCategoriesError(null);
        const catRes = await apiFetch<CategoriesResponse>("/api/v1/categories");
        if (active) {
          setCategories(catRes.categories ?? []);
        }
      } catch (err) {
        if (active) setCategoriesError(err instanceof Error ? err.message : "Gagal memuat ringkasan kategori.");
      } finally {
        if (active) setCategoriesLoading(false);
      }
    }

    loadCategories();
    return () => {
      active = false;
    };
  }, [user, categoriesAttempt]);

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
  }, [user, analyticsPath, analyticsAttempt]);

  const displayYear = effectiveYear ?? 2026;
  const displayMonthNum = effectiveMonthNum ?? 1;
  const availableYears =
    analytics?.available_years && analytics.available_years.length > 0
      ? analytics.available_years
      : [displayYear];

  const monthIndex = Number(analytics?.month.split("-")[1] ?? 1) - 1;
  const saldoKas = analytics?.pivot_table.saldo_monthly[monthIndex] ?? 0;
  const investmentBulanIni =
    analytics?.pivot_table.groups.find((g) => g.type === "INVESTMENT")
      ?.monthly_totals[monthIndex] ?? 0;

  return (
    <ProtectedRoute>
      <AppShell wide>
        <div className="space-y-6">
          {analytics && (
            <BalanceBand
              saldoKas={saldoKas}
              totalIncome={analytics.insights.current_month_total_income}
              totalExpenses={analytics.insights.current_month_expense}
              investment={investmentBulanIni}
            />
          )}

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0">
              <h1 className="text-[28px] leading-[1.25] font-bold wrap-anywhere text-ink">
                Halo{greetingName ? `, ${greetingName}` : ""}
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
                  className="min-h-11 bg-transparent text-sm font-bold text-ink focus:outline-none"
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
                className="inline-flex min-h-11 items-center justify-center rounded-card border px-4 py-2 text-sm font-bold btn-outline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                SPK Belanja
              </Link>
            </div>
          </div>

          {error && (
            <LoadError
              message={analytics ? `${error} Data terakhir masih ditampilkan.` : error}
              onRetry={() => setAnalyticsAttempt((attempt) => attempt + 1)}
            />
          )}

          {loading && (
            <div role="status" className="rounded-card border border-hairline-strong bg-canvas p-4 text-sm text-muted">
              {analytics ? "Memuat periode baru. Data terakhir masih ditampilkan." : "Memuat visualisasi arus kas…"}
            </div>
          )}

          {analytics && (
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
            <section className="min-w-0 rounded-card border border-hairline-strong bg-canvas p-5">
              <h2 className="text-xs font-bold tracking-wider text-muted uppercase">
                Profil pengguna
              </h2>
              {syncedProfile ? (
                <dl className="mt-3 space-y-1.5 text-xs">
                  {syncedProfile.bio && (
                    <p className="pb-1 text-sm wrap-anywhere text-body">{syncedProfile.bio}</p>
                  )}
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Email</dt>
                    <dd className="min-w-0 text-right wrap-anywhere text-ink">{syncedProfile.email}</dd>
                  </div>
                  <div className="flex justify-between gap-4">
                    <dt className="text-muted">Terdaftar</dt>
                    <dd className="text-body">
                      {new Date(syncedProfile.created_at).toLocaleString(
                        "id-ID"
                      )}
                    </dd>
                  </div>
                  <Link href="/settings" className="inline-flex min-h-11 items-center font-bold text-link hover:underline">
                    Ubah profil
                  </Link>
                </dl>
              ) : syncError ? (
                <div className="mt-3 space-y-2">
                  <p role="alert" className="text-sm wrap-anywhere text-danger">{syncError}</p>
                  <button
                    type="button"
                    onClick={refreshSync}
                    className="min-h-11 rounded-card border px-3 text-xs font-bold btn-outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    Coba Sinkronisasi Ulang
                  </button>
                </div>
              ) : (
                <p role="status" className="mt-3 text-sm text-muted">
                  Menyinkronkan profil…
                </p>
              )}
            </section>

            <section className="min-w-0 rounded-card border border-hairline-strong bg-canvas p-5">
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <h2 className="text-xs font-bold tracking-wider text-muted uppercase">
                  Ringkasan Kategori (5 Tipe)
                </h2>
                <Link
                  href="/categories"
                  className="inline-flex min-h-11 items-center rounded-ctrl text-xs font-bold text-link hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  Kelola Kategori
                </Link>
              </div>
              {categoriesLoading ? (
                <p role="status" className="mt-3 text-sm text-muted">Memuat ringkasan kategori…</p>
              ) : categoriesError ? (
                <LoadError message={categoriesError} onRetry={() => setCategoriesAttempt((attempt) => attempt + 1)} />
              ) : categories.length === 0 ? (
                <p className="mt-3 text-sm text-muted">Belum ada kategori transaksi.</p>
              ) : (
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
                        className={`inline-flex rounded-chip px-2 py-0.5 text-[11px] font-semibold ${t.badgeClass}`}
                      >
                        {t.label}
                      </span>
                      <span className="font-medium text-muted">
                        {count} kategori
                      </span>
                    </li>
                  );
                })}
                </ul>
              )}
            </section>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
