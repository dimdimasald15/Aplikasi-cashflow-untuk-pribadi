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
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { rupiah } from "@/lib/format";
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
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {[0, 1, 2].map((i) => (
        <div
          key={i}
          className="rounded-tile border border-hairline-strong bg-canvas p-5"
          aria-busy="true"
        >
          <div className="h-4 w-24 rounded-ctrl bg-hairline" />
          <div className="mt-4 h-2 w-full rounded-full bg-hairline" />
          <div className="mt-4 flex gap-6">
            <div className="h-8 w-24 rounded-ctrl bg-hairline" />
            <div className="h-8 w-24 rounded-ctrl bg-hairline" />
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
  const [toast, setToast] = useState<string | null>(null);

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

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => setToast(null), 4000);
  }, []);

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
      <div className="space-y-6">
        <BudgetsSkeleton />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Anggaran Bulanan
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tetapkan batas pengeluaran per kategori. Realisasi dihitung
            otomatis dari transaksi Expense bulan ini.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {/* period-switcher: panah lingkaran mengapit label periode */}
          <div className="flex items-center gap-2 rounded-full bg-mint-50 px-2 py-1.5">
            <button
              type="button"
              aria-label="Bulan sebelumnya"
              onClick={() => setPicked(shiftMonth(period, -1))}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-mint-50 text-sm text-primary transition-colors hover:bg-mint-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              ‹
            </button>
            <span className="min-w-[7.5rem] text-center text-sm font-bold text-primary">
              {monthLabel(period)}
            </span>
            <button
              type="button"
              aria-label="Bulan berikutnya"
              onClick={() => setPicked(shiftMonth(period, 1))}
              className="flex h-11 w-11 items-center justify-center rounded-full bg-mint-50 text-sm text-primary transition-colors hover:bg-mint-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              ›
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-lift transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            + Tetapkan Anggaran
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-card border border-hairline-strong bg-canvas p-4 text-sm text-body">
          <p className="text-danger">{error}</p>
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
            className="mt-3 rounded-ctrl border border-hairline-strong px-3 py-1.5 text-xs font-bold text-primary transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            Coba lagi
          </button>
        </div>
      )}

      {loading ? (
        <BudgetsSkeleton />
      ) : budgets.length === 0 ? (
        <div className="rounded-panel bg-canvas-soft p-8 text-center">
          <p className="text-sm text-body">
            Belum ada anggaran untuk bulan ini. Tetapkan batas untuk
            kategori pertamamu.
          </p>
          <button
            type="button"
            onClick={openCreate}
            className="mt-4 inline-flex items-center justify-center rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary shadow-lift transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          >
            + Tetapkan Anggaran
          </button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {budgets.map((budget) => {
            const pct = budget.amount > 0 ? (budget.spent / budget.amount) * 100 : 0;
            const over = budget.spent > budget.amount;
            return (
              <div
                key={budget.id}
                className="rounded-tile border border-hairline-strong bg-canvas p-5"
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-bold text-ink">{budget.category}</p>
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
                      onClick={() => setDeletingBudget(budget)}
                      className="flex h-11 items-center justify-center rounded-ctrl border border-danger px-3 text-xs font-bold text-danger transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                    >
                      Hapus
                    </button>
                  </div>
                </div>

                {/* progress-bar: track mint-100, isi primary; bagian lebihnya error */}
                <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-mint-100">
                  <div
                    className="h-full rounded-full bg-primary transition-all"
                    style={{ width: `${Math.min(pct, 100)}%` }}
                  />
                  {over && (
                    <div
                      className="absolute inset-y-0 rounded-r-full bg-danger"
                      style={{
                        left: `${100 / Math.max(pct, 100)}%`,
                        right: 0,
                      }}
                    />
                  )}
                </div>

                <div className="mt-4 flex gap-6">
                  <div>
                    <p className="text-xs font-medium text-muted">Terpakai</p>
                    <p className="text-base font-bold tabular-nums text-ink">
                      {rupiah(budget.spent)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs font-medium text-muted">Batas</p>
                    <p className="text-base font-bold tabular-nums text-ink">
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
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={editing ? "Ubah anggaran" : "Tetapkan anggaran"}
        >
          <div className="w-full max-w-md rounded-card bg-canvas p-6 shadow-overlay">
            <h2 className="text-lg font-bold text-ink">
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
                <div className="mt-1 rounded-ctrl border border-hairline-strong bg-canvas focus-within:border-primary">
                  <select
                    id="budget-category"
                    value={categoryName}
                    onChange={(e) => setCategoryName(e.target.value)}
                    disabled={!!editing}
                    className="w-full bg-transparent px-3 py-2 text-sm text-ink focus:outline-none disabled:text-muted"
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
                <div className="mt-1 flex items-center rounded-ctrl border border-hairline-strong bg-canvas focus-within:border-primary">
                  <span className="pl-3 text-sm text-muted">Rp</span>
                  <input
                    id="budget-amount"
                    type="text"
                    inputMode="numeric"
                    value={amountInput}
                    onChange={(e) => setAmountInput(formatAmountInput(e.target.value))}
                    placeholder="500.000"
                    className="w-full bg-transparent px-2 py-2 text-right text-sm tabular-nums text-ink focus:outline-none"
                  />
                </div>
              </div>

              {formError && (
                <p className="rounded-ctrl border border-danger px-3 py-2 text-xs text-danger">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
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
          </div>
        </div>
      )}

      {deletingBudget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Konfirmasi hapus anggaran"
        >
          <div className="w-full max-w-sm rounded-card bg-canvas p-6 shadow-overlay">
            <h2 className="text-lg font-bold text-ink">Hapus anggaran?</h2>
            <p className="mt-2 text-sm text-body">
              Anggaran <strong>{deletingBudget.category}</strong> untuk{" "}
              {monthLabel(deletingBudget.month)} akan dihapus. Transaksi
              kategori ini tidak terpengaruh.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeletingBudget(null)}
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
          </div>
        </div>
      )}

      {toast && (
        <div
          role="status"
          className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2 rounded-card border border-hairline-strong bg-canvas px-4 py-2.5 text-sm text-ink shadow-overlay"
        >
          {toast}
        </div>
      )}
    </div>
  );
}

export default function BudgetsPage() {
  return (
    <ProtectedRoute>
      <AppShell>
        <Suspense fallback={<BudgetsSkeleton />}>
          <BudgetsContent />
        </Suspense>
      </AppShell>
    </ProtectedRoute>
  );
}