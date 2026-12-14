"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import { computeWeekOfMonth, formatIDR, todayDateInput } from "@/lib/format";
import {
  TRANSACTION_TYPES,
  type Category,
  type OcrReceiptResponse,
  type Transaction,
  type TransactionPayload,
  type TransactionType,
} from "@/types/transaction";

interface TransactionFormProps {
  categories: Category[];
  initialData?: Transaction | null;
  ocrDraft?: OcrReceiptResponse | null;
  onSubmit: (payload: TransactionPayload) => Promise<void>;
  onCancel: () => void;
}

function extractDateInputFromISO(rawTimestamp?: string): string {
  if (!rawTimestamp) return todayDateInput();
  const trimmed = rawTimestamp.trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    return trimmed.slice(0, 10);
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, "0");
    const d = String(parsed.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  return todayDateInput();
}

function formatOcrDraftNotes(ocrDraft: OcrReceiptResponse): string {
  const rawNotes = ocrDraft.notes?.trim() ?? "";
  let merchant = ocrDraft.merchant_name?.trim() ?? "";
  if (!merchant && rawNotes.includes(" - ")) {
    merchant = rawNotes.split(" - ")[0]?.trim() ?? "";
  }

  let formatted = rawNotes;
  if (ocrDraft.raw_items && ocrDraft.raw_items.length > 0) {
    const itemList = ocrDraft.raw_items
      .map((item) => {
        const itemName = item.name?.trim() || "Item";
        return `${itemName} (${formatIDR(item.price)})`;
      })
      .join(", ");
    formatted = merchant ? `${merchant} - ${itemList}` : itemList;
  }

  if (formatted.length > 500) {
    return `${formatted.slice(0, 497)}...`;
  }
  return formatted;
}

export function TransactionForm({
  categories,
  initialData,
  ocrDraft,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const isEditing = Boolean(initialData);
  const initialType: TransactionType =
    initialData?.type ?? ocrDraft?.suggested_type ?? "EXPENSE";
  const [txType, setTxType] = useState<TransactionType>(initialType);

  const filteredCategories = useMemo(
    () => categories.filter((c) => c.type === txType),
    [categories, txType]
  );

  const resolvedInitialCategory = useMemo(() => {
    const matching = categories.filter((c) => c.type === initialType);
    if (initialData?.category) {
      const exactOrCaseMatch = matching.find(
        (c) => c.name.toLowerCase() === initialData.category.trim().toLowerCase()
      );
      return exactOrCaseMatch ? exactOrCaseMatch.name : initialData.category;
    }
    if (ocrDraft) {
      const byId = matching.find((c) => c.id === ocrDraft.suggested_category_id);
      if (byId) return byId.name;
      if (ocrDraft.suggested_category_name) {
        const byName = matching.find(
          (c) =>
            c.name.toLowerCase() ===
            ocrDraft.suggested_category_name.trim().toLowerCase()
        );
        if (byName) return byName.name;
      }
    }
    return matching[0]?.name ?? "";
  }, [categories, initialData, initialType, ocrDraft]);

  const normalizedInitialDate = initialData?.date
    ? initialData.date.slice(0, 10)
    : ocrDraft
      ? extractDateInputFromISO(ocrDraft.timestamp)
      : todayDateInput();

  const [amount, setAmount] = useState<string>(
    initialData
      ? String(initialData.amount)
      : ocrDraft && ocrDraft.nominal > 0
        ? String(ocrDraft.nominal)
        : ""
  );
  const [category, setCategory] = useState<string>(resolvedInitialCategory);
  const [date, setDate] = useState<string>(normalizedInitialDate);
  const [week, setWeek] = useState<number>(
    initialData
      ? initialData.week >= 1 && initialData.week <= 5
        ? initialData.week
        : computeWeekOfMonth(normalizedInitialDate)
      : computeWeekOfMonth(normalizedInitialDate)
  );
  const [notes, setNotes] = useState<string>(
    initialData?.notes ?? (ocrDraft ? formatOcrDraftNotes(ocrDraft) : "")
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleTypeChange(nextType: TransactionType) {
    setTxType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.name === category)) {
      setCategory(matching[0]?.name ?? "");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setError("Nominal harus lebih besar dari 0.");
      return;
    }
    if (!category.trim()) {
      setError("Kategori wajib dipilih.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError("Format tanggal tidak valid.");
      return;
    }
    if (isEditing && (week < 1 || week > 5)) {
      setError("Minggu ke- harus antara 1 sampai 5.");
      return;
    }
    if (notes.trim().length > 500) {
      setError("Catatan maksimal 500 karakter.");
      return;
    }

    try {
      setSubmitting(true);
      const payload: TransactionPayload = {
        type: txType,
        amount: parsedAmount,
        category: category.trim(),
        date,
        notes: notes.trim(),
      };
      if (!isEditing && ocrDraft?.receipt_url) {
        payload.source_image_url = ocrDraft.receipt_url;
      }
      if (isEditing) {
        payload.week = week;
      }
      await onSubmit(payload);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan transaksi."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {isEditing ? "Edit Transaksi" : "Tambah Transaksi"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {ocrDraft && !isEditing && (
          <div className="mt-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-slate-700">
            <p className="font-semibold text-blue-900">
              Data diisi otomatis dari hasil Scan Struk (OCR)
            </p>
            <p className="mt-0.5 text-blue-800/80">
              Silakan tinjau atau ubah nilai sebelum menekan Simpan Transaksi.
              {ocrDraft.receipt_url && (
                <span className="ml-1 font-medium text-emerald-700">
                  Foto nota otomatis dilampirkan ke transaksi.
                </span>
              )}
            </p>
            {ocrDraft.raw_items.length > 0 && (
              <div className="mt-2 max-h-28 overflow-y-auto rounded-lg border border-blue-100 bg-white/90 px-2.5 py-2">
                <p className="mb-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  Item Terbaca ({ocrDraft.raw_items.length})
                </p>
                <ul className="space-y-1">
                  {ocrDraft.raw_items.map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate text-slate-700">
                        {item.name || "Item"}
                      </span>
                      <span className="shrink-0 font-medium text-slate-900">
                        {formatIDR(item.price)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <span className="block text-sm font-medium text-slate-700">
              Tipe Klasifikasi
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TRANSACTION_TYPES.map((t) => {
                const selected = txType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => handleTypeChange(t.value)}
                    className={`rounded-xl border px-3 py-2 text-left text-xs font-semibold transition-colors ${
                      selected
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    <div>{t.label}</div>
                    <div className="mt-0.5 text-[10px] font-normal text-slate-500">
                      {t.cashDirection === "+" ? "+ Saldo Kas" : "- Saldo Kas"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-sm font-medium text-slate-700"
            >
              Nominal (Rp)
            </label>
            <input
              id="tx-amount"
              type="number"
              min="1"
              step="any"
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="Contoh: 25000"
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tx-category"
                  className="block text-sm font-medium text-slate-700"
                >
                  Kategori
                </label>
                <Link
                  href="/categories"
                  className="text-xs font-medium text-blue-600 hover:text-blue-700"
                >
                  Kelola
                </Link>
              </div>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {filteredCategories.length === 0 ? (
                  <option value="">Belum ada kategori</option>
                ) : (
                  <>
                    {category &&
                      !filteredCategories.some(
                        (cat) => cat.name === category
                      ) && (
                        <option value={category}>{category} (tersimpan)</option>
                      )}
                    {filteredCategories.map((cat) => (
                      <option key={cat.id} value={cat.name}>
                        {cat.name}
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div>
              <label
                htmlFor="tx-date"
                className="block text-sm font-medium text-slate-700"
              >
                Tanggal
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              />
              {!isEditing && (
                <p className="mt-1 text-[11px] text-slate-500">
                  Otomatis masuk ke Minggu ke-{computeWeekOfMonth(date)}
                </p>
              )}
            </div>
          </div>

          {isEditing && (
            <div>
              <label
                htmlFor="tx-week"
                className="block text-sm font-medium text-slate-700"
              >
                Minggu ke- (Week)
              </label>
              <select
                id="tx-week"
                value={week}
                onChange={(e) => setWeek(Number(e.target.value))}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {[1, 2, 3, 4, 5].map((w) => (
                  <option key={w} value={w}>
                    Minggu ke-{w}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Catatan (Opsional)
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Contoh: Makan siang di kantin"
              className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || filteredCategories.length === 0}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Menyimpan..."
                : isEditing
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
