"use client";

import Link from "next/link";
import {
  Suspense,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { AppDialog } from "@/components/AppDialog";
import { AppShell } from "@/components/AppShell";
import { LoadError } from "@/components/LoadError";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { useToast } from "@/components/Toast";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { persen, rupiah } from "@/lib/format";
import { type Category } from "@/types/transaction";
import { type Budget, type BudgetPayload, type BudgetsResponse } from "@/types/budget";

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

const BUDGET_GRID = "grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-3";

function monthKey(year: number, monthIndex: number): string {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

function monthLabel(key: string): string {
  const [year, month] = key.split("-");
  const idx = Number(month) - 1;
  if (!year || idx < 0 || idx > 11) return key;
  return `${MONTH_LABELS[idx]} ${year}`;
}

function shiftMonth(key: string, delta: number): string {
  const [year, month] = key.split("-").map(Number);
  const total = year * 12 + (month - 1) + delta;
  return monthKey(Math.floor(total / 12), ((total % 12) + 12) % 12);
}

function parseAmountInput(raw: string): number | null {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isFinite(n) ? n : null;
}

function formatAmountInput(raw: string): string {
  const digits = raw.replace(/[^\d]/g, "");
  if (!digits) return "";
  return new Intl.NumberFormat("id-ID").format(Number(digits));
}

function BudgetsSkeleton() {
  return (
    <div role="status" className={BUDGET_GRID}>
      <span className="sr-only">Memuat anggaran…</span>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-tile border border-hairline-strong bg-canvas p-5"
          aria-hidden="true"
        >
          <div className="h-4 w-24 rounded-ctrl bg-hairline" />
          <div className="mt-4 h-2 w-full rounded-full bg-hairline" />
          <div className="mt-4 grid grid-cols-2 gap-3">
            <div className="h-8 w-full max-w-24 rounded-ctrl bg-hairline" />
            <div className="h-8 w-full max-w-24 rounded-ctrl bg-hairline" />
          </div>
        </div>
      ))}
    </div>
  );
}

// Bulan sekarang dibaca lewat useSyncExternalStore: saat prerender (server)
// nilainya null sehingga tidak ada pembacaan waktu yang tidak stabil.
const subscribe = () => () => {};
const getClientMonth = () => {
  const d = new Date();
  return monthKey(d.getFullYear(), d.getMonth());
};
const getServerMonth = () => null;

function BudgetsContent() {
  const { user } = useAuth();
  const [picked, setPicked] = useState<string | null>(null);
  const currentMonth = useSyncExternalStore(subscribe, getClientMonth, getServerMonth);
  const period = picked ?? currentMonth;
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Anggaran hanya masuk akal untuk pengeluaran; realisasi dihitung dari EXPENSE.
  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "EXPENSE"),
    [categories]
  );

  const availableCategories = useMemo(
    () =>
      expenseCategories.filter(
        (c) => !budgets.some((b) => b.category.toLowerCase() === c.name.toLowerCase())
      ),
    [expenseCategories, budgets]
  );

  const showToast = toast.success;

  useEffect(() => {
    let active = true;

    async function init() {
      if (!user || !period) return;
      try {
        setLoading(true);
        setError(null);
        const [budgetsData, categoriesData] = await Promise.all([
          apiFetch<BudgetsResponse>(`/api/v1/budgets?month=${encodeURIComponent(period)}`),
          apiFetch<{ categories: Category[] }>("/api/v1/categories"),
        ]);
        if (active) {
          setBudgets(budgetsData.budgets ?? []);
          setCategories(categoriesData.categories ?? []);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Gagal memuat anggaran.");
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
  }, [user, period, retryCount]);

  function openCreate() {
    setEditing(null);
    setCategoryName("");
    setAmountInput("");
    setFormError(null);
    setFormOpen(true);
  }

  function openEdit(budget: Budget) {
    setEditing(budget);
    setCategoryName(budget.category);
    setAmountInput(new Intl.NumberFormat("id-ID").format(budget.amount));
    setFormError(null);
    setFormOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);

    if (!period) return;
    if (!categoryName) {
      setFormError("Pilih kategori terlebih dahulu.");
      return;
    }
    const amount = parseAmountInput(amountInput);
    if (amount === null || amount <= 0) {
      setFormError("Nominal harus lebih dari Rp 0.");
      return;
    }

    const payload: BudgetPayload = {
      category: categoryName,
      month: period,
      amount,
    };

    try {
      setSubmitting(true);
      await apiFetch<Budget>("/api/v1/budgets", {
        method: "PUT",
        body: JSON.stringify(payload),
      });
      setFormOpen(false);
      setEditing(null);
      setRetryCount((count) => count + 1);
      showToast("Anggaran disimpan");
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Gagal menyimpan anggaran.");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingBudget) return;
    try {
      setDeleting(true);
      setDeleteError(null);
      await apiFetch(`/api/v1/budgets/${deletingBudget.id}`, {
        method: "DELETE",
      });
      setDeletingBudget(null);
      setRetryCount((count) => count + 1);
      showToast("Anggaran dihapus");
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : "Gagal menghapus anggaran.");
    } finally {
      setDeleting(false);
    }
  }

  if (!period) {
    return (
      <div className="@container">
        <BudgetsSkeleton />
      </div>
    );
  }

  return (
    <div className="@container space-y-6">
      <div className="flex w-full min-w-0 flex-col gap-3 @4xl:flex-row @4xl:items-center @4xl:justify-between">
        <div className="min-w-0">
          <h1 className="text-[28px] font-bold tracking-tight text-ink">
            Anggaran Bulanan
          </h1>
          <p className="mt-1 text-sm text-body">
            Tetapkan batas pengeluaran per kategori. Realisasi dihitung otomatis dari
            transaksi Expense pada periode terpilih.
          </p>
        </div>

        <div className="flex w-full min-w-0 flex-col items-start gap-2.5 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center @4xl:shrink-0 @4xl:flex-nowrap">
          {/* period-switcher: pertahankan lebar natural agar proporsional di 375px */}
          <div className="flex max-w-full items-center gap-1.5 rounded-full bg-mint-50 px-2 py-1.5">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setPicked(shiftMonth(period, -1))}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mint-50 text-sm text-primary transition-colors hover:bg-mint-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:size-11"
            >
              ‹
            </button>
            <input
              type="month"
              aria-label="Periode anggaran"
              value={period}
              onChange={(e) => {
                if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) {
                  setPicked(e.target.value);
                }
              }}
              className="h-10 min-w-0 rounded-ctrl border border-hairline-strong bg-canvas px-2.5 text-sm font-bold text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary sm:h-11"
            />
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setPicked(shiftMonth(period, 1))}
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mint-50 text-sm text-primary transition-colors hover:bg-mint-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:size-11"
            >
              ›
            </button>
          </div>

          <button
            type="button"
            onClick={openCreate}
            disabled={loading || Boolean(error) || expenseCategories.length === 0}
            className="inline-flex min-h-11 shrink-0 items-center justify-center whitespace-nowrap rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-lift transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
          >
            + Tetapkan Anggaran
          </button>
        </div>
      </div>

      {loading ? (
        <BudgetsSkeleton />
      ) : error ? (
        <LoadError message={error} onRetry={() => setRetryCount((count) => count + 1)} />
      ) : budgets.length === 0 ? (
        <div className="rounded-panel bg-canvas-soft p-8 text-center">
          <p className="text-sm text-body">
            {expenseCategories.length === 0
              ? "Buat kategori pengeluaran sebelum menetapkan anggaran."
              : "Belum ada anggaran untuk periode ini. Tetapkan batas untuk kategori pertamamu."}
          </p>
          {expenseCategories.length === 0 ? (
            <Link href="/categories" className="mt-4 inline-flex min-h-11 items-center rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary hover:bg-primary-deep focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
              Kelola kategori
            </Link>
          ) : (
            <button
              type="button"
              onClick={openCreate}
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-lift transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              + Tetapkan Anggaran
            </button>
          )}
        </div>
      ) : (
        <div className={BUDGET_GRID}>
          {budgets.map((budget) => {
            const over = budget.spent > budget.amount;
            const usage = budget.amount > 0 ? budget.spent / budget.amount : null;
            const limitWidth = over ? budget.amount / budget.spent : (usage ?? 0);
            return (
              <div
                key={budget.id}
                className="rounded-tile border border-hairline-strong bg-canvas p-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold wrap-anywhere text-ink">{budget.category}</h2>
                    <p className="mt-1 text-xs text-muted">{monthLabel(budget.month)}</p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Ubah anggaran ${budget.category}`}
                      onClick={() => openEdit(budget)}
                      className="flex h-11 items-center justify-center rounded-ctrl px-3 text-xs font-bold text-primary transition-colors hover:bg-mint-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus anggaran ${budget.category}`}
                      onClick={() => {
                        setDeleteError(null);
                        setDeletingBudget(budget);
                      }}
                      className="flex h-8 items-center justify-center rounded-ctrl border border-danger px-3 text-xs font-bold text-danger transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <p className="mt-4 text-right text-xs font-medium tabular-nums text-muted">
                  {usage === null ? "Batas Rp 0" : `${persen(usage)} terpakai`}
                </p>
                <div aria-hidden="true" className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-mint-100">
                  <div
                    className="h-full bg-primary transition-[width] duration-150 motion-reduce:transition-none"
                    style={{ width: `${limitWidth * 100}%` }}
                  />
                  {over && <div className="h-full flex-1 bg-danger" />}
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted">Terpakai</p>
                    <p className="text-2xl leading-tight font-bold wrap-anywhere tabular-nums text-ink">
                      {rupiah(budget.spent)}
                    </p>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-muted">Batas</p>
                    <p className="text-2xl leading-tight font-bold wrap-anywhere tabular-nums text-ink">
                      {rupiah(budget.amount)}
                    </p>
                  </div>
                </div>

                {over && (
                  <p className="mt-2 text-xs font-medium text-danger">
                    Melebihi batas {rupiah(budget.spent - budget.amount)}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {formOpen && (
        <AppDialog labelledBy="budget-form-title" onClose={() => setFormOpen(false)} busy={submitting} className="max-w-md">
            <h2 id="budget-form-title" className="text-xl font-bold wrap-anywhere text-ink">
              {editing ? `Ubah anggaran ${editing.category}` : "Tetapkan anggaran"}
            </h2>
            <p className="mt-1 text-xs text-muted">
              Periode: {monthLabel(period)}
            </p>

            <form onSubmit={handleSubmit} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="budget-category"
                  className="block text-xs font-medium text-muted"
                >
                  Kategori
                </label>
                <div className="mt-1 rounded-ctrl border border-hairline-strong bg-canvas focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                  <select
                    id="budget-category"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    disabled={!!editing}
                    className="min-h-11 w-full bg-transparent px-3 py-2 text-sm text-ink focus:outline-none disabled:text-muted"
                  >
                    <option value="">— Pilih kategori Expense —</option>
                    {(editing
                      ? expenseCategories
                      : availableCategories
                    ).map((c) => (
                      <option key={c.id} value={c.name}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                {!editing && availableCategories.length === 0 && (
                  <p className="mt-1 text-xs text-muted">
                    Semua kategori Expense sudah memiliki anggaran untuk bulan
                    ini.
                  </p>
                )}
              </div>

              <div>
                <label
                  htmlFor="budget-amount"
                  className="block text-xs font-medium text-muted"
                >
                  Batas anggaran
                </label>
                <div className="mt-1 flex items-center rounded-ctrl border border-hairline-strong bg-canvas focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
                  <span className="pl-3 text-sm text-muted">Rp</span>
                  <input
                    id="budget-amount"
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => setAmountInput(formatAmountInput(e.target.value))}
                    placeholder="500.000"
                    className="min-h-11 w-full min-w-0 bg-transparent px-2 py-2 text-right text-sm tabular-nums text-ink focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p role="alert" className="rounded-ctrl border border-danger px-3 py-2 text-xs text-danger">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  disabled={submitting}
                  className="rounded-ctrl bg-canvas-soft px-4 py-2 text-sm font-bold text-primary transition-colors hover:bg-hairline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-lift transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
                >
                  {submitting ? "Menyimpan…" : "Simpan anggaran"}
                </button>
              </div>
            </form>
        </AppDialog>
      )}

      {deletingBudget && (
        <AppDialog labelledBy="delete-budget-title" onClose={() => setDeletingBudget(null)} busy={deleting} className="max-w-sm">
            <h2 id="delete-budget-title" className="text-xl font-bold text-ink">Hapus anggaran?</h2>
            <p className="mt-2 text-sm wrap-anywhere text-body">
              Anggaran <strong>{deletingBudget.category}</strong> untuk{" "}
              {monthLabel(deletingBudget.month)} akan dihapus. Transaksi
              kategori ini tidak terpengaruh.
            </p>
            {deleteError && <p role="alert" className="mt-3 text-sm wrap-anywhere text-danger">{deleteError}</p>}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
                disabled={deleting}
                className="rounded-ctrl bg-canvas-soft px-4 py-2 text-sm font-bold text-primary transition-colors hover:bg-hairline focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="rounded-ctrl border border-danger bg-canvas px-4 py-2 text-sm font-bold text-danger transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 disabled:opacity-50"
              >
                {deleting ? "Menghapus…" : "Hapus anggaran"}
              </button>
            </div>
        </AppDialog>
      )}
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={
          <div className="@container">
            <BudgetsSkeleton />
          </div>
        }>
          <BudgetsContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}
