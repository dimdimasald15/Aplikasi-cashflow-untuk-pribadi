"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { CsvImportExportBar } from "@/components/CsvImportExportBar";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ReceiptPreviewModal } from "@/components/ReceiptPreviewModal";
import { ReceiptScannerModal } from "@/components/ReceiptScannerModal";
import { TransactionForm } from "@/components/TransactionForm";
import { useAuth } from "@/context/AuthContext";
import { apiDownload, apiFetch } from "@/lib/api";
import { computeWeekOfMonth, formatDateID, formatIDR } from "@/lib/format";
import {
  TRANSACTION_TYPES,
  TRANSACTION_TYPE_MAP,
  type BulkDeleteResponse,
  type Category,
  type OcrReceiptResponse,
  type Transaction,
  type TransactionPayload,
  type TransactionType,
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
  const [typeFilter, setTypeFilter] = useState<TransactionType | "">("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);
  const [ocrDraft, setOcrDraft] = useState<OcrReceiptResponse | null>(null);
  const [previewingTx, setPreviewingTx] = useState<Transaction | null>(null);
  const [bulkDownloadingReceipts, setBulkDownloadingReceipts] =
    useState<boolean>(false);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState<boolean>(false);
  const [bulkDeleting, setBulkDeleting] = useState<boolean>(false);

  const visibleIdSet = useMemo(
    () => new Set(transactions.map((tx) => tx.id)),
    [transactions]
  );

  const activeSelectedIds = useMemo(
    () => selectedIds.filter((id) => visibleIdSet.has(id)),
    [selectedIds, visibleIdSet]
  );

  const activeSelectedSet = useMemo(
    () => new Set(activeSelectedIds),
    [activeSelectedIds]
  );

  const allSelected =
    transactions.length > 0 && activeSelectedIds.length === transactions.length;
  const partiallySelected =
    activeSelectedIds.length > 0 &&
    activeSelectedIds.length < transactions.length;

  const visibleReceiptTxIds = useMemo(
    () =>
      transactions
        .filter((tx) => Boolean(tx.source_image_url?.trim()))
        .map((tx) => tx.id),
    [transactions]
  );

  const selectedReceiptTxIds = useMemo(
    () =>
      transactions
        .filter(
          (tx) =>
            activeSelectedSet.has(tx.id) &&
            Boolean(tx.source_image_url?.trim())
        )
        .map((tx) => tx.id),
    [transactions, activeSelectedSet]
  );

  const categoryColorMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const c of categories) {
      map.set(`${c.type}:${c.name.toLowerCase()}`, c.color_code);
      map.set(c.name.toLowerCase(), c.color_code);
    }
    return map;
  }, [categories]);

  const filterableCategories = useMemo(() => {
    if (!typeFilter) return categories;
    return categories.filter((c) => c.type === typeFilter);
  }, [categories, typeFilter]);

  const summary = useMemo(() => {
    let income = 0;
    let expense = 0;
    let investment = 0;
    let debtIn = 0;
    let debtOut = 0;

    for (const tx of transactions) {
      switch (tx.type) {
        case "INCOME":
          income += tx.amount;
          break;
        case "EXPENSE":
          expense += tx.amount;
          break;
        case "INVESTMENT":
          investment += tx.amount;
          break;
        case "DEBT_IN":
          debtIn += tx.amount;
          break;
        case "DEBT_OUT":
          debtOut += tx.amount;
          break;
      }
    }

    const cashBalance = income + debtIn - (expense + investment + debtOut);
    return { income, expense, investment, debtIn, debtOut, cashBalance };
  }, [transactions]);

  const loadTransactions = useCallback(async () => {
    if (!user) return;
    const data = await apiFetch<TransactionsResponse>(
      buildTransactionPath(monthFilter, typeFilter, categoryFilter)
    );
    setTransactions(data.transactions ?? []);
  }, [user, monthFilter, typeFilter, categoryFilter]);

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
            buildTransactionPath(monthFilter, typeFilter, categoryFilter)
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
  }, [user, monthFilter, typeFilter, categoryFilter]);

  function toggleSelectAll() {
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(transactions.map((tx) => tx.id));
    }
  }

  function toggleRowSelection(id: string) {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }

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
    setOcrDraft(null);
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
      setSelectedIds((prev) => prev.filter((id) => id !== deletingTx.id));
      await loadTransactions();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menghapus transaksi."
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmBulkDelete() {
    if (activeSelectedIds.length === 0) return;
    try {
      setBulkDeleting(true);
      setError(null);
      await apiFetch<BulkDeleteResponse>("/api/v1/transactions/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: activeSelectedIds }),
      });
      setBulkConfirmOpen(false);
      setSelectedIds([]);
      await loadTransactions();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal menghapus transaksi terpilih."
      );
    } finally {
      setBulkDeleting(false);
    }
  }

  async function handleBulkDownloadReceipts(txIds: string[]) {
    if (txIds.length === 0) return;
    try {
      setBulkDownloadingReceipts(true);
      setError(null);
      const { blob, filename } = await apiDownload(
        "/api/v1/receipts/bulk-download",
        "nota-transaksi.zip",
        {
          method: "POST",
          body: JSON.stringify({ transaction_ids: txIds }),
        }
      );
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = filename;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Gagal mengunduh arsip nota transaksi."
      );
    } finally {
      setBulkDownloadingReceipts(false);
    }
  }

  return (
    <ProtectedRoute>
      <AppShell wide>
        <div className="space-y-6 pb-20">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                Manajemen Transaksi (5 Klasifikasi)
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                Pisahkan arus kas Income, Expense, Investment, Hutang, dan
                Piutang secara akurat.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CsvImportExportBar
                month={monthFilter || undefined}
                typeFilter={typeFilter}
                categoryFilter={categoryFilter || undefined}
                onImported={async () => {
                  const [catRes, txRes] = await Promise.all([
                    apiFetch<CategoriesResponse>("/api/v1/categories"),
                    apiFetch<TransactionsResponse>(
                      buildTransactionPath(
                        monthFilter,
                        typeFilter,
                        categoryFilter
                      )
                    ),
                  ]);
                  setCategories(catRes.categories ?? []);
                  setTransactions(txRes.transactions ?? []);
                }}
              />
              <button
                type="button"
                onClick={() => {
                  setScannerOpen(true);
                }}
                disabled={categories.length === 0}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
              >
                <svg
                  className="h-4 w-4 text-blue-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 9a2 2 0 012-2h2l1.5-2h7L17 7h2a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M15 13a3 3 0 11-6 0 3 3 0 016 0z"
                  />
                </svg>
                Scan Struk (OCR)
              </button>
              <button
                type="button"
                onClick={() => handleBulkDownloadReceipts(visibleReceiptTxIds)}
                disabled={
                  visibleReceiptTxIds.length === 0 || bulkDownloadingReceipts
                }
                title={
                  visibleReceiptTxIds.length === 0
                    ? "Belum ada nota tersimpan pada daftar transaksi ini"
                    : `Unduh ${visibleReceiptTxIds.length} nota tersimpan (.zip)`
                }
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <svg
                  className="h-4 w-4 text-emerald-600"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2M7 10l5 5m0 0l5-5m-5 5V3"
                  />
                </svg>
                {bulkDownloadingReceipts
                  ? "Mengunduh ZIP..."
                  : `Download Nota (${visibleReceiptTxIds.length})`}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingTx(null);
                  setOcrDraft(null);
                  setFormOpen(true);
                }}
                disabled={categories.length === 0}
                className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                + Tambah Transaksi
              </button>
            </div>
          </div>

          <section className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <div className="col-span-2 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:col-span-1">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Saldo Kas
              </p>
              <p
                className={`mt-1 text-lg font-bold ${
                  summary.cashBalance >= 0 ? "text-slate-900" : "text-red-600"
                }`}
              >
                {formatIDR(summary.cashBalance)}
              </p>
              <p className="mt-0.5 text-[11px] text-slate-500">
                ({transactions.length} transaksi)
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-emerald-700">
                Total Income
              </p>
              <p className="mt-1 text-base font-bold text-emerald-800">
                {formatIDR(summary.income)}
              </p>
            </div>
            <div className="rounded-2xl border border-rose-200 bg-rose-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-rose-700">
                Total Expenses
              </p>
              <p className="mt-1 text-base font-bold text-rose-800">
                {formatIDR(summary.expense)}
              </p>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-amber-700">
                Investment
              </p>
              <p className="mt-1 text-base font-bold text-amber-800">
                {formatIDR(summary.investment)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
                Hutang / Piutang
              </p>
              <p className="mt-1 text-xs font-semibold text-sky-700">
                +Hutang: {formatIDR(summary.debtIn)}
              </p>
              <p className="mt-0.5 text-xs font-semibold text-purple-700">
                -Piutang: {formatIDR(summary.debtOut)}
              </p>
            </div>
          </section>

          <section className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-3">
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
                  onChange={(e) => {
                    setMonthFilter(e.target.value);
                    setSelectedIds([]);
                  }}
                  className="block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setMonthFilter("");
                      setSelectedIds([]);
                    }}
                    className="rounded-lg border border-slate-200 px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="filter-type"
                className="block text-xs font-medium uppercase tracking-wider text-slate-500"
              >
                Filter Tipe
              </label>
              <select
                id="filter-type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value as TransactionType | "");
                  setCategoryFilter("");
                  setSelectedIds([]);
                }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Semua Tipe</option>
                {TRANSACTION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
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
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setSelectedIds([]);
                }}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                <option value="">Semua Kategori</option>
                {filterableCategories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
              </select>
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
                        <th className="w-10 px-4 py-3">
                          <input
                            type="checkbox"
                            aria-label="Pilih semua transaksi yang tampil"
                            checked={allSelected}
                            ref={(el) => {
                              if (el) {
                                el.indeterminate = partiallySelected;
                              }
                            }}
                            onChange={toggleSelectAll}
                            className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                          />
                        </th>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Week</th>
                        <th className="px-4 py-3">Tipe</th>
                        <th className="px-4 py-3">Kategori</th>
                        <th className="px-4 py-3">Catatan</th>
                        <th className="px-4 py-3 text-center">Nota</th>
                        <th className="px-4 py-3 text-right">Nominal</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx) => {
                        const typeMeta = TRANSACTION_TYPE_MAP[tx.type];
                        const color =
                          categoryColorMap.get(
                            `${tx.type}:${tx.category.toLowerCase()}`
                          ) ??
                          categoryColorMap.get(tx.category.toLowerCase()) ??
                          "#64748b";
                        const weekNum =
                          tx.week >= 1 && tx.week <= 5
                            ? tx.week
                            : computeWeekOfMonth(tx.date);
                        const isChecked = activeSelectedSet.has(tx.id);

                        return (
                          <tr
                            key={tx.id}
                            className={
                              isChecked
                                ? "bg-blue-50/50 hover:bg-blue-50/70"
                                : "hover:bg-slate-50/60"
                            }
                          >
                            <td className="px-4 py-3.5">
                              <input
                                type="checkbox"
                                aria-label={`Pilih transaksi ${tx.category} ${tx.date}`}
                                checked={isChecked}
                                onChange={() => toggleRowSelection(tx.id)}
                                className="h-4 w-4 cursor-pointer rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-slate-700">
                              {formatDateID(tx.date)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span className="inline-flex rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                                Minggu ke-{weekNum}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span
                                className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                                  typeMeta?.badgeClass ??
                                  "border-slate-200 bg-slate-50 text-slate-700"
                                }`}
                              >
                                {typeMeta?.label ?? tx.type}
                              </span>
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5">
                              <span className="inline-flex items-center gap-2 rounded-full border border-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                                <span
                                  className="h-2 w-2 rounded-full"
                                  style={{ backgroundColor: color }}
                                />
                                {tx.category}
                              </span>
                            </td>
                            <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                              {tx.notes || "-"}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-center">
                              {tx.source_image_url?.trim() ? (
                                <button
                                  type="button"
                                  onClick={() => setPreviewingTx(tx)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-blue-100"
                                >
                                  <svg
                                    className="h-3.5 w-3.5"
                                    fill="none"
                                    viewBox="0 0 24 24"
                                    stroke="currentColor"
                                    strokeWidth={2}
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                    />
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                    />
                                  </svg>
                                  Lihat Nota
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">-</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900">
                              {typeMeta?.cashDirection === "+" ? "+" : "-"}
                              {formatIDR(tx.amount)}
                            </td>
                            <td className="whitespace-nowrap px-4 py-3.5 text-right">
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOcrDraft(null);
                                    setEditingTx(tx);
                                    setFormOpen(true);
                                  }}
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

                <div className="md:hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-medium text-slate-700">
                    <label className="inline-flex cursor-pointer items-center gap-2">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        ref={(el) => {
                          if (el) {
                            el.indeterminate = partiallySelected;
                          }
                        }}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                      />
                      <span>Pilih Semua ({transactions.length})</span>
                    </label>
                    {activeSelectedIds.length > 0 && (
                      <span className="font-semibold text-blue-700">
                        {activeSelectedIds.length} terpilih
                      </span>
                    )}
                  </div>
                  <ul className="divide-y divide-slate-100">
                    {transactions.map((tx) => {
                      const typeMeta = TRANSACTION_TYPE_MAP[tx.type];
                      const color =
                        categoryColorMap.get(
                          `${tx.type}:${tx.category.toLowerCase()}`
                        ) ??
                        categoryColorMap.get(tx.category.toLowerCase()) ??
                        "#64748b";
                      const weekNum =
                        tx.week >= 1 && tx.week <= 5
                          ? tx.week
                          : computeWeekOfMonth(tx.date);
                      const isChecked = activeSelectedSet.has(tx.id);

                      return (
                        <li
                          key={tx.id}
                          className={`space-y-2 p-4 ${
                            isChecked ? "bg-blue-50/40" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <input
                                type="checkbox"
                                aria-label={`Pilih transaksi ${tx.category} ${tx.date}`}
                                checked={isChecked}
                                onChange={() => toggleRowSelection(tx.id)}
                                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                              />
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                                    typeMeta?.badgeClass ??
                                    "border-slate-200 bg-slate-50 text-slate-700"
                                  }`}
                                >
                                  {typeMeta?.label ?? tx.type}
                                </span>
                                <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-2 py-0.5 text-xs font-medium text-slate-800">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: color }}
                                  />
                                  {tx.category}
                                </span>
                              </div>
                            </div>
                            <span className="whitespace-nowrap text-sm font-bold text-slate-900">
                              {typeMeta?.cashDirection === "+" ? "+" : "-"}
                              {formatIDR(tx.amount)}
                            </span>
                          </div>
                          <div className="flex items-center justify-between pl-6 text-xs text-slate-500">
                            <span>
                              {formatDateID(tx.date)} • Minggu ke-{weekNum}
                            </span>
                            <div className="flex gap-3">
                              {tx.source_image_url?.trim() && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewingTx(tx)}
                                  className="font-medium text-emerald-700"
                                >
                                  Lihat Nota
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setOcrDraft(null);
                                  setEditingTx(tx);
                                  setFormOpen(true);
                                }}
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
                            <p className="pl-6 text-xs text-slate-600">
                              {tx.notes}
                            </p>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </>
            )}
          </section>
        </div>

        {activeSelectedIds.length > 0 && (
          <div className="fixed bottom-4 left-1/2 z-40 flex w-[calc(100%-1.5rem)] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-white shadow-xl">
            <span className="text-xs font-semibold sm:text-sm">
              {activeSelectedIds.length} item dipilih
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="rounded-xl border border-slate-600 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={
                  selectedReceiptTxIds.length === 0 || bulkDownloadingReceipts
                }
                onClick={() => handleBulkDownloadReceipts(selectedReceiptTxIds)}
                className="rounded-xl bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {bulkDownloadingReceipts
                  ? "Mengunduh..."
                  : `Download Nota (${selectedReceiptTxIds.length})`}
              </button>
              <button
                type="button"
                onClick={() => setBulkConfirmOpen(true)}
                className="rounded-xl bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
              >
                Hapus Terpilih ({activeSelectedIds.length} item)
              </button>
            </div>
          </div>
        )}

        {previewingTx && (
          <ReceiptPreviewModal
            transaction={previewingTx}
            onClose={() => setPreviewingTx(null)}
          />
        )}

        {scannerOpen && (
          <ReceiptScannerModal
            onScanned={(result) => {
              setEditingTx(null);
              setOcrDraft(result);
              setScannerOpen(false);
              setFormOpen(true);
            }}
            onClose={() => setScannerOpen(false)}
          />
        )}

        {formOpen && (
          <TransactionForm
            key={
              editingTx?.id ??
              (ocrDraft
                ? `ocr-${ocrDraft.timestamp}-${ocrDraft.nominal}-${ocrDraft.suggested_category_id}`
                : "new")
            }
            categories={categories}
            initialData={editingTx}
            ocrDraft={ocrDraft}
            onSubmit={handleSave}
            onCancel={() => {
              setFormOpen(false);
              setEditingTx(null);
              setOcrDraft(null);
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

        {bulkConfirmOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h2 className="text-base font-bold text-slate-900">
                Hapus {activeSelectedIds.length} Transaksi Terpilih?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Sebanyak{" "}
                <span className="font-semibold text-slate-900">
                  {activeSelectedIds.length} transaksi
                </span>{" "}
                yang Anda pilih akan dihapus permanen sekaligus. Tindakan ini
                tidak dapat dibatalkan.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkConfirmOpen(false)}
                  disabled={bulkDeleting}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDelete}
                  disabled={bulkDeleting}
                  className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {bulkDeleting
                    ? "Menghapus..."
                    : `Ya, Hapus (${activeSelectedIds.length})`}
                </button>
              </div>
            </div>
          </div>
        )}
      </AppShell>
    </ProtectedRoute>
  );
}

function buildTransactionPath(
  month: string,
  typeFilter: TransactionType | "",
  category: string
): string {
  const params = new URLSearchParams();
  if (month) params.set("month", month);
  if (typeFilter) params.set("type", typeFilter);
  if (category) params.set("category", category);
  const qs = params.toString();
  return qs ? `/api/v1/transactions?${qs}` : "/api/v1/transactions";
}
