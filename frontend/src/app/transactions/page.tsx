"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { TransactionForm } from "@/components/TransactionForm";
import { useAuth } from "@/context/AuthContext";
import { apiFetch } from "@/lib/api";
import { formatDateID, formatIDR } from "@/lib/format";
import type {
  Category,
  Transaction,
  TransactionPayload,
} from "@/types/transaction";

interface TransactionsResponse {
  transactions: Transaction[];
}

interface CategoriesResponse {
  categories: Category[];
}

export default function TransactionsPage() {
  const { user } = useAuth();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(c.name.toLowerCase(), c.color_code);
    }
    return map;
  }, [categories]);

  const totalAmount = useMemo(
    () => transactions.reduce((sum, tx) => sum + tx.amount, 0),
    [transactions]
  );

  const loadTransactions = useCallback(async () => {
    if (!user) return;
    const params = new URLSearchParams();
    if (monthFilter) params.set("month", monthFilter);
    if (categoryFilter) params.set("category", categoryFilter);
    const qs = params.toString();
    const path = qs ? `/api/v1/transactions?${qs}` : "/api/v1/transactions";

    const data = await apiFetch<TransactionsResponse>(path);
    setTransactions(data.transactions ?? []);
  }, [user, monthFilter, categoryFilter]);

  useEffect(() => {
    let active = true;

    async function loadInitial() {
      if (!user) return;
      try {
        setLoading(true);
        setError(null);
        const [catRes, txRes] = await Promise.all([
          apiFetch<CategoriesResponse>("/api/v1/categories"),
          apiFetch<TransactionsResponse>(
            buildTransactionPath(monthFilter, categoryFilter)
          ),
        ]);
        if (!active) return;
        setCategories(catRes.categories ?? []);
        setTransactions(txRes.transactions ?? []);
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Gagal memuat data transaksi."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitial();
    return () => {
      active = false;
    };
  }, [user, monthFilter, categoryFilter]);

  async function handleSave(payload: TransactionPayload) {
    if (editingTx) {
      await apiFetch<Transaction>(`/api/v1/transactions/${editingTx.id}`, {
        method: "PUT",
        body: JSON.stringify({
          ...payload,
          source_image_url: editingTx.source_image_url,
          ocr_confidence_score: editingTx.ocr_confidence_score,
        }),
      });
    } else {
      await apiFetch<Transaction>("/api/v1/transactions", {
        method: "POST",
        body: JSON.stringify(payload),
      });
    }
    setFormOpen(false);
    setEditingTx(null);
    await loadTransactions();
  }

  async function handleConfirmDelete() {
    if (!deletingTx) return;
    try {
      setDeleting(true);
      setError(null);
      await apiFetch(`/api/v1/transactions/${deletingTx.id}`, {
        method: "DELETE",
      });
      setDeletingTx(null);
      await loadTransactions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus transaksi."
      );
    } finally {
      setDeleting(false);
    }
  }

  function openCreateModal() {
    setEditingTx(null);
    setFormOpen(true);
  }

  function openEditModal(tx: Transaction) {
    setEditingTx(tx);
    setFormOpen(true);
  }

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Manajemen Transaksi
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Catat, filter, ubah, dan hapus transaksi pengeluaran Anda.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateModal}
              disabled={categories.length === 0}
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              + Tambah Transaksi
            </button>
          </div>

          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3 sm:items-end">
            <div>
              <label
                htmlFor="filter-month"
                className="block text-xs font-medium uppercase tracking-wider text-slate-500"
              >
                Filter Bulan
              </label>
              <div className="mt-1 flex items-center gap-2">
                <input
                  id="filter-month"
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => setMonthFilter("")}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-category"
                className="block text-xs font-medium uppercase tracking-wider text-slate-500"
              >
                Filter Kategori
              </label>
              <select
                id="filter-category"
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-right">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Total ({transactions.length} Transaksi)
              </p>
              <p className="mt-0.5 text-lg font-bold text-slate-900">
                {formatIDR(totalAmount)}
              </p>
            </div>
          </section>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            {loading ? (
              <div className="p-8 text-center text-sm text-slate-500">
                Memuat daftar transaksi...
              </div>
            ) : transactions.length === 0 ? (
              <div className="p-10 text-center">
                <p className="text-sm font-medium text-slate-700">
                  Belum ada transaksi yang sesuai.
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Klik &ldquo;+ Tambah Transaksi&rdquo; untuk mencatat transaksi
                  pertama Anda.
                </p>
              </div>
            ) : (
              <>
                <div className="hidden overflow-x-auto md:block">
                  <table className="min-w-full divide-y divide-slate-200 text-sm">
                    <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th className="px-5 py-3">Tanggal</th>
                        <th className="px-5 py-3">Kategori</th>
                        <th className="px-5 py-3">Catatan</th>
                        <th className="px-5 py-3 text-right">Nominal</th>
                        <th className="px-5 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => {
                        const color =
                          categoryColorMap.get(tx.category.toLowerCase()) ??
                          "#64748b";
                        return (
                          <tr key={tx.id} className="hover:bg-slate-50/60">
                            <td className="whitespace-nowrap px-5 py-3.5 text-slate-700">
                              {formatDateID(tx.date)}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5">
                              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                {tx.category}
                              </span>
                            </td>
                            <td className="max-w-xs truncate px-5 py-3.5 text-slate-600">
                              {tx.notes || "-"}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right font-semibold text-slate-900">
                              {formatIDR(tx.amount)}
                            </td>
                            <td className="whitespace-nowrap px-5 py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(tx)}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeletingTx(tx)}
                                  className="rounded-lg border border-red-200 px-2.5 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                                >
                                  Hapus
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <ul className="divide-y divide-slate-100 md:hidden">
                  {transactions.map((tx) => {
                    const color =
                      categoryColorMap.get(tx.category.toLowerCase()) ??
                      "#64748b";
                    return (
                      <li key={tx.id} className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: color }}
                            />
                            {tx.category}
                          </span>
                          <span className="text-sm font-bold text-slate-900">
                            {formatIDR(tx.amount)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-slate-500">
                          <span>{formatDateID(tx.date)}</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => openEditModal(tx)}
                              className="font-medium text-blue-600"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeletingTx(tx)}
                              className="font-medium text-red-600"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                        {tx.notes && (
                          <p className="text-xs text-slate-600">{tx.notes}</p>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </div>

        {formOpen && (
          <TransactionForm
            categories={categories}
            initialData={editingTx}
            onSubmit={handleSave}
            onCancel={() => {
              setFormOpen(false);
              setEditingTx(null);
            }}
          />
        )}

        {deletingTx && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h2 className="text-base font-bold text-slate-900">
                Hapus Transaksi?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Transaksi{" "}
                <span className="font-semibold text-slate-900">
                  {deletingTx.category} ({formatIDR(deletingTx.amount)})
                </span>{" "}
                pada {formatDateID(deletingTx.date)} akan dihapus permanen.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingTx(null)}
                  disabled={deleting}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  disabled={deleting}
                  className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
                >
                  {deleting ? "Menghapus..." : "Ya, Hapus"}
                </button>
              </div>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}

function buildTransactionPath(month: string, category: string): string {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (category) params.set("category", category);
  const qs = params.toString();
  return qs ? `/api/v1/transactions?${qs}` : "/api/v1/transactions";
}
