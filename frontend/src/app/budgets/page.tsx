"use client";

import {
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { AppShell } from "@/components/AppShell";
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

const budgetGrid = "grid min-w-0 gap-4 @xl:grid-cols-2 @4xl:grid-cols-3";
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";
const primaryButton = `inline-flex min-h-11 items-center justify-center rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary shadow-lift hover:bg-primary-deep disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint disabled:shadow-none ${focusRing}`;
const outlineButton = `inline-flex min-h-11 items-center justify-center rounded-card border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-primary hover:bg-canvas-soft disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint ${focusRing}`;
const dangerButton = `inline-flex min-h-11 items-center justify-center rounded-card border border-danger bg-canvas px-4 py-2 text-sm font-bold text-danger hover:bg-canvas-soft disabled:cursor-not-allowed disabled:border-hairline disabled:bg-hairline disabled:text-faint ${focusRing}`;
const periodButton = `inline-flex size-11 shrink-0 items-center justify-center rounded-full text-lg text-forest hover:bg-mint-100 ${focusRing}`;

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
    <div className={budgetGrid} role="status">
      <span className="sr-only">Memuat anggaran...</span>
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-tile border border-hairline-strong bg-canvas p-5"
          aria-busy="true"
        >
          <div className="h-4 w-24 rounded-ctrl bg-hairline" />
          <div className="mt-4 h-2 w-full rounded-full bg-hairline" />
          <div className="mt-4 grid grid-cols-2 gap-4">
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
  const toast = useToast();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Budget | null>(null);
  const [categoryName, setCategoryName] = useState("");
  const [amountInput, setAmountInput] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [deletingBudget, setDeletingBudget] = useState<Budget | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const loadBudgets = useCallback(
    async (month: string) => {
      if (!user) return;
      const data = await apiFetch<BudgetsResponse>(
        `/api/v1/budgets?month=${encodeURIComponent(month)}`
      );
      setBudgets(data.budgets ?? []);
    },
    [user]
  );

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
  }, [user, period]);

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
      await loadBudgets(period);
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
      setError(null);
      await apiFetch(`/api/v1/budgets/${deletingBudget.id}`, {
        method: "DELETE",
      });
      setDeletingBudget(null);
      await loadBudgets(deletingBudget.month);
      showToast("Anggaran dihapus");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menghapus anggaran.");
    } finally {
      setDeleting(false);
    }
  }

  if (!period) {
    return (
      <div className="@container min-w-0">
        <BudgetsSkeleton />
      </div>
    );
  }

  return (
    <div className="@container min-w-0 space-y-6">
      <header className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:justify-between">
        <div>
          <p className="text-xs font-bold tracking-wider text-muted uppercase">Anggaran</p>
          <h1 className="mt-1 text-[28px] leading-tight font-bold text-ink">
            Anggaran bulanan
          </h1>
          <p className="mt-1 text-sm text-body">
            Tetapkan batas per kategori dan pantau pengeluaran pada bulan yang dipilih.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3 @3xl:shrink-0">
          <div role="group" aria-label="Periode anggaran" className="inline-flex max-w-full items-center gap-1 rounded-full bg-mint-50 p-1">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setPicked(shiftMonth(period, -1))}
              className={periodButton}
            >
              ‹
            </button>
            <span aria-live="polite" className="min-w-0 px-2 text-center text-sm font-bold text-forest">
              {monthLabel(period)}
            </span>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setPicked(shiftMonth(period, 1))}
              className={periodButton}
            >
              ›
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className={`${primaryButton} w-full @lg:w-auto`}
          >
            Tetapkan anggaran
          </button>
        </div>
      </header>

      {error && (
        <div className="rounded-card border border-hairline-strong bg-canvas p-4 text-sm text-body">
          <p role="alert" className="text-danger">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setLoading(true);
              loadBudgets(period).catch((err) =>
                setError(err instanceof Error ? err.message : "Gagal memuat anggaran.")
              )
                .finally(() => setLoading(false));
            }}
            className={`mt-3 ${outlineButton}`}
          >
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <BudgetsSkeleton />
      ) : budgets.length === 0 ? !error && (
        <div className="rounded-card border border-hairline-strong bg-canvas p-6 text-center">
          <p className="text-sm text-body">
            Belum ada anggaran untuk bulan ini. Tetapkan batas untuk
            kategori pertamamu.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className={`mt-4 ${primaryButton}`}
          >
            Tetapkan anggaran
          </button>
        </div>
      ) : (
        <div className={budgetGrid}>
          {budgets.map((budget) => {
            const over = budget.spent > budget.amount;
            const usage = budget.amount > 0 ? budget.spent / budget.amount : null;
            const withinLimitWidth = over
              ? (budget.amount / budget.spent) * 100
              : Math.min((usage ?? 0) * 100, 100);
            return (
              <article
                key={budget.id}
                className="min-w-0 rounded-tile border border-hairline-strong bg-canvas p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="min-w-0 flex-1 text-sm font-bold wrap-anywhere text-ink">{budget.category}</h2>
                  <div className="flex flex-wrap items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Ubah anggaran ${budget.category}`}
                      onClick={() => openEdit(budget)}
                      className={`inline-flex min-h-11 items-center justify-center rounded-card px-3 text-xs font-bold text-primary hover:bg-mint-50 ${focusRing}`}
                    >
                      Ubah
                    </button>
                    <button
                      type="button"
                      aria-label={`Hapus anggaran ${budget.category}`}
                      onClick={() => setDeletingBudget(budget)}
                      className={`inline-flex min-h-11 items-center justify-center rounded-card border border-danger px-3 text-xs font-bold text-danger hover:bg-canvas-soft ${focusRing}`}
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted">
                  <span>Realisasi</span>
                  <span className="font-medium tabular-nums">{usage === null ? "Batas Rp 0" : persen(usage)}</span>
                </div>
                <div
                  role="meter"
                  aria-label={`Realisasi anggaran ${budget.category}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={over ? 100 : withinLimitWidth}
                  aria-valuetext={`${rupiah(budget.spent)} dari batas ${rupiah(budget.amount)}`}
                  className="mt-1.5 flex h-2 overflow-hidden rounded-full bg-mint-100"
                >
                  <div
                    className="h-full shrink-0 bg-primary"
                    style={{ width: `${withinLimitWidth}%` }}
                  />
                  {over && <div className="h-full flex-1 bg-danger" />}
                </div>

                <dl className="mt-3 grid grid-cols-2 gap-3">
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Terpakai</dt>
                    <dd className="text-2xl font-bold wrap-anywhere tabular-nums text-ink">
                      {rupiah(budget.spent)}
                    </dd>
                  </div>
                  <div className="min-w-0">
                    <dt className="text-xs font-medium text-muted">Batas</dt>
                    <dd className="text-2xl font-bold wrap-anywhere tabular-nums text-ink">
                      {rupiah(budget.amount)}
                    </dd>
                  </div>
                </dl>

                {over && (
                  <p className="mt-2 text-xs font-medium text-danger">
                    Melebihi batas {rupiah(budget.spent - budget.amount)}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      )}

      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? "Ubah anggaran" : "Tetapkan anggaran"}
        >
          <div className="max-h-[90dvh] w-full max-w-md overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 shadow-overlay sm:p-6">
            <h2 className="text-lg font-bold wrap-anywhere text-ink">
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
                <div className="mt-1 rounded-ctrl border border-hairline-strong bg-canvas focus-within:ring-2 focus-within:ring-primary">
                  <select
                    id="budget-category"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    disabled={!!editing}
                    className="min-h-11 w-full min-w-0 bg-transparent px-3 py-2 text-sm text-ink focus:outline-none disabled:bg-hairline disabled:text-muted"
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
                    {expenseCategories.length === 0
                      ? "Belum ada kategori pengeluaran yang bisa dianggarkan."
                      : "Semua kategori pengeluaran sudah memiliki anggaran bulan ini."}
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
                <div className="mt-1 flex items-center rounded-ctrl border border-hairline-strong bg-canvas focus-within:ring-2 focus-within:ring-primary">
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
                  className={outlineButton}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className={primaryButton}
                >
                  {submitting ? "Menyimpan…" : "Simpan anggaran"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deletingBudget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus anggaran"
        >
          <div className="max-h-[90dvh] w-full max-w-sm overflow-y-auto rounded-card border border-hairline-strong bg-canvas p-5 shadow-overlay">
            <h2 className="text-lg font-bold text-ink">Hapus anggaran?</h2>
            <p className="mt-2 text-sm wrap-anywhere text-body">
              Anggaran <strong>{deletingBudget.category}</strong> untuk{" "}
              {monthLabel(deletingBudget.month)} akan dihapus. Transaksi
              kategori ini tidak terpengaruh.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
                className={outlineButton}
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className={dangerButton}
              >
                {deleting ? "Menghapus…" : "Hapus anggaran"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<div className="@container min-w-0"><BudgetsSkeleton /></div>}>
          <BudgetsContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}
