"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { CsvImportExportBar } from "@/components/CsvImportExportBar";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { ReceiptPreviewModal } from "@/components/ReceiptPreviewModal";
import { ReceiptScannerModal } from "@/components/ReceiptScannerModal";
import { useToast } from "@/components/Toast";
import { TransactionForm } from "@/components/TransactionForm";
import { ReceiptSplitModal } from "@/components/ReceiptSplitModal";
import { useAuth } from "@/context/AuthContext";
import { apiDownload, apiFetch } from "@/lib/api";
import { formatIDR, rupiah } from "@/lib/format";
import { extractBackendReceiptPath } from "@/lib/receipt";
import {
  TransactionList,
  dangerButton,
  fieldClass,
  focusRing,
  formatTransactionDate,
  outlineButton,
  primaryButton,
} from "./TransactionList";
import { TransactionPagination } from "./TransactionPagination";
import { TransactionDetailPanel } from "./TransactionDetailPanel";
import { groupTransactions, receiptTransactionIds } from "./transactionGroups";
import {
  TRANSACTION_TYPES,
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

const summaryCard = "min-w-0 rounded-card border border-hairline-strong bg-canvas p-4";
const summaryLabel = "flex items-center gap-2 text-xs font-medium text-muted";
const summaryValue = "mt-1 min-w-0 text-lg font-bold [overflow-wrap:anywhere] tabular-nums text-ink @2xl:text-2xl";
const maxBulkDeleteTransactions = 500;

function focusOverlayButton(overlay: HTMLDivElement | null) {
  overlay?.querySelector<HTMLButtonElement>("button:not(:disabled)")?.focus();
}

function handleDetailOverlayKey(event: KeyboardEvent<HTMLDivElement>, onDismiss: () => void) {
  if (event.key === "Escape") {
    event.preventDefault();
    onDismiss();
  } else if (event.key === "Tab") {
    const buttons = event.currentTarget.querySelectorAll<HTMLButtonElement>("button:not(:disabled)");
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (first && last && event.target === (event.shiftKey ? first : last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }
}

export default function TransactionsPage() {
  return (
    <ProtectedRoute>
      <AppShell wide>
        <TransactionsContent />
      </AppShell>
    </ProtectedRoute>
  );
}

function TransactionsContent() {
  const { user } = useAuth();
  const toast = useToast();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [monthFilter, setMonthFilter] = useState<string>("");
  const [typeFilter, setTypeFilter] = useState<TransactionType | "">("");
  const [categoryFilter, setCategoryFilter] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(100);
  const listRef = useRef<HTMLElement>(null);

  const [formOpen, setFormOpen] = useState<boolean>(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [scannerOpen, setScannerOpen] = useState<boolean>(false);
  const [ocrDraft, setOcrDraft] = useState<OcrReceiptResponse | null>(null);
  const [previewingTx, setPreviewingTx] = useState<Transaction | null>(null);
  const [detail, setDetail] = useState<{ transaction: Transaction; visit: number } | null>(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const detailTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [bulkDownloadingReceipts, setBulkDownloadingReceipts] =
    useState<boolean>(false);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const [selectedGroups, setSelectedGroups] = useState<string[]>([]);
  const [bulkConfirmOpen, setBulkConfirmOpen] = useState<boolean>(false);
  const [bulkDeleting, setBulkDeleting] = useState<boolean>(false);

  // Keep each receipt together, including when its transactions straddle a page boundary.
  const groups = useMemo(() => groupTransactions(transactions), [transactions]);
  const pageCount = Math.max(1, Math.ceil(groups.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const pageStart = (safePage - 1) * pageSize;
  const pageGroups = groups.slice(pageStart, pageStart + pageSize);
  const selectedGroupKeys = new Set(selectedGroups);
  const activeSelectedGroups = pageGroups.filter((group) => selectedGroupKeys.has(group.key));
  const activeSelectedIds = activeSelectedGroups.flatMap((group) => group.transactions.map((tx) => tx.id));
  const allSelected = pageGroups.length > 0 && activeSelectedGroups.length === pageGroups.length;
  const partiallySelected = activeSelectedGroups.length > 0 && !allSelected;
  const tooManyToDelete = activeSelectedIds.length > maxBulkDeleteTransactions;

  const visibleReceiptTxIds = useMemo(() => receiptTransactionIds(groups), [groups]);
  const selectedReceiptTxIds = receiptTransactionIds(activeSelectedGroups);
  const previewReceiptPath = extractBackendReceiptPath(previewingTx?.source_image_url);
  const previewReceiptItems = previewReceiptPath
    ? groups.find((group) => group.receiptPath === previewReceiptPath)?.transactions
    : undefined;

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
  }, [user, monthFilter, typeFilter, categoryFilter, retryCount]);

  function openCreateForm() {
    setEditingTx(null);
    setOcrDraft(null);
    setFormOpen(true);
  }

  function openEditForm(tx: Transaction) {
    setOcrDraft(null);
    setEditingTx(tx);
    setFormOpen(true);
  }

  function openDetails(transaction: Transaction, trigger: HTMLButtonElement | null) {
    detailTriggerRef.current = trigger;
    setDetail((previous) => ({ transaction, visit: (previous?.visit ?? 0) + 1 }));
    setDetailOpen(true);
  }

  function closeDetails(removed = false) {
    setDetailOpen(false);
    const trigger = detailTriggerRef.current;
    requestAnimationFrame(() => {
      (removed || !trigger?.isConnected ? listRef.current : trigger)?.focus({ preventScroll: true });
    });
  }

  function toggleSelectAll() {
    setSelectedGroups(allSelected ? [] : pageGroups.map((group) => group.key));
  }

  function resetPageSelection() {
    setPage(1);
    setSelectedGroups([]);
  }

  function changePage(nextPage: number) {
    setPage(nextPage);
    setSelectedGroups([]);
    listRef.current?.scrollIntoView({ block: "start" });
  }

  function changePageSize(nextSize: number) {
    setPageSize(nextSize);
    changePage(1);
  }

  function toggleGroupSelection(key: string) {
    setSelectedGroups((prev) =>
      prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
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

  function handleReceiptSplitSaved(count: number) {
    setOcrDraft(null);
    resetPageSelection();
    toast.success(`${count} transaksi struk disimpan.`);
    void loadTransactions().catch(() => {
      setError("Transaksi sudah tersimpan, tetapi daftar belum dimuat ulang.");
    });
  }

  async function handleConfirmDelete() {
    if (!deletingTx) return;
    try {
      setDeleting(true);
      await apiFetch(`/api/v1/transactions/${deletingTx.id}`, {
        method: "DELETE",
      });
      if (detailOpen && detail?.transaction.id === deletingTx.id) closeDetails(true);
      setDeletingTx(null);
      await loadTransactions();
      toast.success("Transaksi dihapus.");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Gagal menghapus transaksi."
      );
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmBulkDelete() {
    if (activeSelectedIds.length === 0 || tooManyToDelete) return;
    try {
      setBulkDeleting(true);
      await apiFetch<BulkDeleteResponse>("/api/v1/transactions/bulk-delete", {
        method: "POST",
        body: JSON.stringify({ ids: activeSelectedIds }),
      });
      setBulkConfirmOpen(false);
      setSelectedGroups([]);
      await loadTransactions();
      toast.success("Transaksi terpilih dihapus.");
    } catch (err) {
      toast.error(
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
      toast.error(
        err instanceof Error
          ? err.message
          : "Gagal mengunduh arsip nota transaksi."
      );
    } finally {
      setBulkDownloadingReceipts(false);
    }
  }

  return (
    <>
        <div inert={detailOpen} className="@container min-w-0 space-y-6">
          <header className="flex flex-col gap-4 @lg:flex-row @lg:items-start @lg:justify-between">
            <div>
              <p className="text-xs font-bold tracking-wider text-muted uppercase">Transaksi</p>
              <h1 className="text-[28px] leading-tight font-bold text-ink">
                Manajemen transaksi
              </h1>
              <p className="mt-1 text-sm text-body">
                Pisahkan arus kas Income, Expense, Investment, Hutang, dan
                Piutang secara akurat.
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateForm}
              disabled={categories.length === 0}
              className={`${primaryButton} w-full @lg:w-auto @lg:shrink-0`}
            >
              Tambah transaksi
            </button>
          </header>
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
                className={outlineButton}
              >
                <svg
                  className="h-4 w-4"
                  aria-hidden="true"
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
                aria-disabled={visibleReceiptTxIds.length === 0 || bulkDownloadingReceipts}
                title={
                  visibleReceiptTxIds.length === 0
                    ? "Belum ada nota tersimpan pada daftar transaksi ini"
                    : `Unduh ${visibleReceiptTxIds.length} nota tersimpan (.zip)`
                }
                className={`${outlineButton} disabled:border-hairline disabled:bg-hairline disabled:text-faint disabled:opacity-100! disabled:shadow-none`}
              >
                <svg
                  className="h-4 w-4"
                  aria-hidden="true"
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
            </div>

          <section aria-label="Ringkasan transaksi" className="grid grid-cols-2 gap-3 @2xl:grid-cols-3 @6xl:grid-cols-5">
            <div className={`${summaryCard} col-span-2 @2xl:col-span-1`}>
              <p className={summaryLabel}>Saldo Transaksi</p>
              <p className={summaryValue}>{rupiah(summary.cashBalance)}</p>
              <p className="mt-1 text-xs text-muted">belum termasuk saldo awal</p>
              <p className="text-xs text-muted">
                ({transactions.length} transaksi)
              </p>
            </div>
            {[
              { label: "Total Income", value: summary.income, dot: "bg-tx-income" },
              { label: "Total Expenses", value: summary.expense, dot: "bg-tx-expense" },
              { label: "Investment", value: summary.investment, dot: "bg-tx-investment" },
            ].map(({ label, value, dot }) => (
              <div key={label} className={summaryCard}>
                <p className={summaryLabel}>
                  <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} />
                  {label}
                </p>
                <p className={summaryValue}>{rupiah(value)}</p>
              </div>
            ))}
            <div className={`${summaryCard} col-span-2 space-y-2 @2xl:col-span-1`}>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <p className={summaryLabel}>
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-tx-debt-in" />
                  Hutang
                </p>
                <p className="ml-auto text-right text-sm font-medium wrap-anywhere tabular-nums text-ink">
                  +{rupiah(summary.debtIn)}
                </p>
              </div>
              <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                <p className={summaryLabel}>
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-tx-debt-out" />
                  Piutang
                </p>
                <p className="ml-auto text-right text-sm font-medium wrap-anywhere tabular-nums text-ink">
                  −{rupiah(summary.debtOut)}
                </p>
              </div>
            </div>
          </section>

          <section aria-label="Filter transaksi" className="grid grid-cols-1 gap-4 rounded-card border border-hairline-strong bg-canvas p-4 @2xl:grid-cols-2">
            <div className="min-w-0">
              <label
                htmlFor="filter-month"
                className="block text-xs font-bold text-muted"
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
                    resetPageSelection();
                  }}
                  className={`w-full min-w-0 ${fieldClass}`}
                />
                {monthFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setMonthFilter("");
                      resetPageSelection();
                    }}
                    className={outlineButton}
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            <fieldset className="min-w-0 @2xl:order-last @2xl:col-span-2">
              <legend className="text-xs font-bold text-muted">
                Filter Tipe
              </legend>
              <div className="mt-1 flex flex-wrap gap-2">
                {([{ value: "", label: "Semua tipe" } as const, ...TRANSACTION_TYPES]).map(({ value, label }) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={typeFilter === value}
                    onClick={() => {
                      if (typeFilter === value) return;
                      setTypeFilter(value);
                      setCategoryFilter("");
                      resetPageSelection();
                    }}
                    className={`min-h-11 rounded-chip px-3 text-sm font-bold ${focusRing} ${
                      typeFilter === value ? "bg-primary text-on-primary" : "bg-mint-50 text-forest hover:bg-mint-100"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </fieldset>

            <div className="min-w-0">
              <label
                htmlFor="filter-category"
                className="block text-xs font-bold text-muted"
              >
                Filter Kategori
              </label>
              <select
                id="filter-category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  resetPageSelection();
                }}
                className={`mt-1 block w-full min-w-0 ${fieldClass}`}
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

          <section ref={listRef} tabIndex={-1} aria-label="Transaksi" aria-busy={loading} className="min-w-0 scroll-mt-20 md:scroll-mt-4">
            {loading ? (
              <div role="status" className="space-y-3 rounded-card border border-hairline-strong p-4">
                <span className="sr-only">Memuat daftar transaksi...</span>
                {[1, 2, 3].map((row) => (
                  <div key={row} aria-hidden="true" className="flex h-12 items-center justify-between gap-4 border-b border-hairline">
                    <div className="h-3 w-1/3 rounded-sm bg-hairline" />
                    <div className="h-3 w-1/5 rounded-sm bg-hairline" />
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="rounded-card border border-hairline-strong p-6 text-center">
                <p role="alert" className="text-sm text-danger">{error}</p>
                <button type="button" className={`mt-3 ${outlineButton}`} onClick={() => setRetryCount((count) => count + 1)}>
                  Coba lagi
                </button>
              </div>
            ) : transactions.length === 0 ? (
              <div className="rounded-card border border-hairline-strong bg-canvas-soft p-6 text-center">
                <svg aria-hidden="true" className="mx-auto size-16 text-primary" viewBox="0 0 64 64" fill="none">
                  <rect x="6" y="6" width="52" height="52" rx="8" className="fill-mint-100" />
                  <path d="M22 18h20v30l-5-3-5 3-5-3-5 3V18Zm5 8h10m-10 7h10m-10 7h6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className="mt-3 text-sm text-body">
                  {typeFilter || categoryFilter
                    ? "Belum ada transaksi yang sesuai dengan filter."
                    : "Belum ada transaksi bulan ini. Catat yang pertama atau scan struk."}
                </p>
                <button type="button" onClick={openCreateForm} disabled={categories.length === 0} className={`mt-4 ${primaryButton}`}>
                  Tambah transaksi
                </button>
              </div>
            ) : (
              <>
                {activeSelectedIds.length > 0 && (
                  <div className="sticky top-16 z-20 mb-2 flex min-w-0 flex-wrap items-center justify-between gap-2 rounded-card border border-hairline-strong bg-canvas p-2 md:top-0">
                    <span role="status" className="px-2 text-sm font-bold text-ink">
                      {activeSelectedGroups.length} dipilih
                      {activeSelectedGroups.length !== activeSelectedIds.length && ` · ${activeSelectedIds.length} transaksi`}
                    </span>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => setSelectedGroups([])} className={outlineButton}>Batal</button>
                      <button
                        type="button"
                        disabled={selectedReceiptTxIds.length === 0 || bulkDownloadingReceipts}
                        onClick={() => handleBulkDownloadReceipts(selectedReceiptTxIds)}
                        className={outlineButton}
                      >
                        {bulkDownloadingReceipts ? "Mengunduh..." : `Unduh nota (${selectedReceiptTxIds.length})`}
                      </button>
                      <button type="button" onClick={() => setBulkConfirmOpen(true)} disabled={tooManyToDelete} className={dangerButton}>Hapus</button>
                    </div>
                    {tooManyToDelete && <p className="basis-full px-2 text-xs text-muted">Pilih maksimal {maxBulkDeleteTransactions} transaksi untuk hapus massal.</p>}
                  </div>
                )}
                <TransactionList
                  groups={pageGroups}
                  categoryColors={categoryColorMap}
                  selected={selectedGroupKeys}
                  allSelected={allSelected}
                  partiallySelected={partiallySelected}
                  onSelectAll={toggleSelectAll}
                  onSelect={toggleGroupSelection}
                  onDetails={openDetails}
                  onPreview={setPreviewingTx}
                  onEdit={openEditForm}
                  onDelete={setDeletingTx}
                />
                <TransactionPagination
                   total={groups.length}
                   transactionCount={transactions.length}
                  page={safePage}
                  pageCount={pageCount}
                  pageSize={pageSize}
                  pageStart={pageStart}
                  onPageChange={changePage}
                  onPageSizeChange={changePageSize}
                />
              </>
            )}
          </section>
        </div>

        <TransactionDetailPanel
          snapshot={detail}
          open={detailOpen}
          covered={Boolean(deletingTx || previewingTx)}
          categoryColors={categoryColorMap}
          onClose={() => closeDetails()}
          onEdit={(tx) => {
            closeDetails();
            openEditForm(tx);
          }}
          onDelete={setDeletingTx}
          onPreview={setPreviewingTx}
        />

        {previewingTx && (
          <div
            className={detailOpen ? "relative z-[56]" : undefined}
            ref={detailOpen ? focusOverlayButton : undefined}
            onKeyDown={detailOpen ? (event) => handleDetailOverlayKey(event, () => setPreviewingTx(null)) : undefined}
          >
            <ReceiptPreviewModal
              key={previewingTx.id}
              transaction={previewingTx}
              items={previewReceiptItems}
              loadAllItems={Boolean(monthFilter || typeFilter || categoryFilter)}
              onClose={() => setPreviewingTx(null)}
            />
          </div>
        )}

        {scannerOpen && (
          <ReceiptScannerModal
            onScanned={(result) => {
              setEditingTx(null);
              setOcrDraft(result);
              setScannerOpen(false);
            }}
            onClose={() => setScannerOpen(false)}
          />
        )}

        {ocrDraft && (
          <ReceiptSplitModal
            receipt={ocrDraft}
            categories={categories}
            onSaved={handleReceiptSplitSaved}
            onClose={() => setOcrDraft(null)}
          />
        )}

        {formOpen && (
          <TransactionForm
            key={editingTx?.id ?? "new"}
            categories={categories}
            initialData={editingTx}
            onSubmit={handleSave}
            onCancel={() => {
              setFormOpen(false);
              setEditingTx(null);
              setOcrDraft(null);
            }}
          />
        )}

        {deletingTx && (
          <div
            className={`fixed inset-0 flex items-center justify-center bg-slate-900/40 px-4 ${detailOpen ? "z-[56]" : "z-50"}`}
            onKeyDown={detailOpen ? (event) => handleDetailOverlayKey(event, () => { if (!deleting) setDeletingTx(null); }) : undefined}
          >
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
              <h2 className="text-base font-bold text-slate-900">
                Hapus Transaksi?
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Transaksi{" "}
                <span className="font-semibold text-slate-900">
                  {deletingTx.category} ({formatIDR(deletingTx.amount)})
                </span>{" "}
                pada {formatTransactionDate(deletingTx.date)} akan dihapus permanen.
              </p>
              <div className="mt-5 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDeletingTx(null)}
                  autoFocus={detailOpen}
                  disabled={deleting}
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
                  className={outlineButton}
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmBulkDelete}
                  disabled={bulkDeleting}
                  className={dangerButton}
                >
                  {bulkDeleting
                    ? "Menghapus..."
                    : `Ya, Hapus (${activeSelectedIds.length})`}
                </button>
              </div>
            </div>
          </div>
        )}
    </>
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
