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

const fieldClass = "mt-1 block min-h-11 w-full min-w-0 rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary";
const focusRing = "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2";

function formatAmountInput(amount: string) {
  const [whole, fraction] = amount.split(".");
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return fraction === undefined ? grouped : `${grouped},${fraction}`;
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
  const [editedOcrFields, setEditedOcrFields] = useState<Partial<Record<"amount" | "date" | "type" | "category" | "notes", true>>>({});
  const isOcrCategory = Boolean(ocrDraft && filteredCategories.some((item) =>
    item.name === category && (item.id === ocrDraft.suggested_category_id ||
      item.name.toLowerCase() === ocrDraft.suggested_category_name?.trim().toLowerCase())
  ));

  function markOcrFieldEdited(field: keyof typeof editedOcrFields) {
    if (ocrDraft && !isEditing) setEditedOcrFields((edited) => ({ ...edited, [field]: true }));
  }

  function ocrChip(field: keyof typeof editedOcrFields, hasValue: boolean) {
    return ocrDraft && !isEditing && hasValue && !editedOcrFields[field] ? (
      <span className="ml-2 inline-block rounded-chip bg-lime-panel px-2 py-0.5 text-xs font-bold text-forest">
        Diisi dari struk
      </span>
    ) : null;
  }

  function handleTypeChange(nextType: TransactionType) {
    if (nextType !== txType) markOcrFieldEdited("type");
    setTxType(nextType);
    const matching = categories.filter((c) => c.type === nextType);
    if (!matching.some((c) => c.name === category)) {
      setCategory(matching[0]?.name ?? "");
      markOcrFieldEdited("category");
    }
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedAmount = Number(amount);
    if (!Number.isFinite(parsedAmount) || parsedAmount < 1) {
      setError("Nominal minimal Rp 1.");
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/30 p-3 sm:p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="transaction-form-title" className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 shadow-overlay sm:p-6">
        <div className="flex items-center justify-between">
          <h2 id="transaction-form-title" className="text-xl font-bold text-ink">
            {isEditing ? "Ubah transaksi" : "Tambah transaksi"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Tutup form transaksi"
            className={`inline-flex size-11 shrink-0 items-center justify-center rounded-ctrl text-muted hover:bg-canvas-soft ${focusRing}`}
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
          <div role="alert" className="mt-4 rounded-card border border-danger p-3 text-sm text-danger">
            {error}
          </div>
        )}

        {ocrDraft && !isEditing && (
          <div className="mt-4 rounded-card bg-mint-50 p-3 text-xs text-forest">
            <p className="font-bold">
              Data diisi otomatis dari hasil Scan Struk (OCR)
            </p>
            <p className="mt-0.5">
              Silakan tinjau atau ubah nilai sebelum menekan Simpan Transaksi.
              {ocrDraft.receipt_url && (
                <span className="ml-1">
                  Foto nota otomatis dilampirkan ke transaksi.
                </span>
              )}
            </p>
            {ocrDraft.raw_items.length > 0 && (
              <div className="mt-2 max-h-28 overflow-y-auto rounded-card border border-hairline bg-canvas px-2.5 py-2">
                <p className="mb-1 text-xs font-bold tracking-wide text-muted uppercase">
                  Item Terbaca ({ocrDraft.raw_items.length})
                </p>
                <ul className="space-y-1">
                  {ocrDraft.raw_items.map((item, idx) => (
                    <li
                      key={`${item.name}-${idx}`}
                      className="flex items-center justify-between gap-2 text-[11px]"
                    >
                      <span className="truncate text-body">
                        {item.name || "Item"}
                      </span>
                      <span className="shrink-0 font-medium tabular-nums text-ink">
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
            <span className="block text-xs font-bold text-body">
              Tipe transaksi {ocrChip("type", Boolean(ocrDraft?.suggested_type))}
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
              {TRANSACTION_TYPES.map((t) => {
                const selected = txType === t.value;
                return (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => handleTypeChange(t.value)}
                    aria-pressed={selected}
                    className={`min-h-11 rounded-ctrl border px-3 py-2 text-left text-xs font-bold ${focusRing} ${
                      selected
                        ? "border-primary bg-mint-50 text-forest"
                        : "border-hairline-strong bg-canvas text-body hover:bg-canvas-soft"
                    }`}
                  >
                    <div>{t.label}</div>
                    <div className="mt-0.5 text-xs font-normal">
                      {t.cashDirection === "+" ? "+ Saldo Kas" : "− Saldo Kas"}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-amount"
              className="block text-xs font-bold text-body"
            >
              Nominal {ocrChip("amount", Boolean(ocrDraft && ocrDraft.nominal > 0))}
            </label>
            <div className="mt-1 flex items-center gap-2 rounded-ctrl border border-hairline-strong bg-canvas px-3 focus-within:ring-2 focus-within:ring-primary">
              <span className="text-sm text-muted">Rp</span>
              <input
                id="tx-amount"
                type="text"
                inputMode="decimal"
                required
                value={formatAmountInput(amount)}
                onChange={(event) => {
                  const input = event.currentTarget;
                  const raw = input.value.replaceAll(".", "").replace(",", ".");
                  if (!/^\d*(?:\.\d*)?$/.test(raw)) return;
                  const caret = input.selectionStart ?? input.value.length;
                  const charactersAfterCaret = input.value.slice(caret).replaceAll(".", "").length;
                  const formatted = formatAmountInput(raw);
                  setAmount(raw);
                  if (raw !== amount) markOcrFieldEdited("amount");
                  requestAnimationFrame(() => {
                    if (document.activeElement !== input || input.value !== formatted) return;
                    let position = formatted.length;
                    let remaining = charactersAfterCaret;
                    while (remaining > 0 && position > 0) {
                      position--;
                      if (formatted[position] !== ".") remaining--;
                    }
                    if (formatted[position - 1] === ".") position--;
                    input.setSelectionRange(position, position);
                  });
                }}
                placeholder="25.000"
                className="min-h-11 min-w-0 flex-1 bg-transparent text-right text-sm tabular-nums text-ink outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-center justify-between">
                <label
                  htmlFor="tx-category"
                  className="block text-xs font-bold text-body"
                >
                  Kategori {ocrChip("category", isOcrCategory)}
                </label>
                <Link
                  href="/categories"
                  className={`text-xs font-bold text-primary ${focusRing}`}
                >
                  Kelola
                </Link>
              </div>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  markOcrFieldEdited("category");
                }}
                className={fieldClass}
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
                className="block text-xs font-bold text-body"
              >
                Tanggal {ocrChip("date", Boolean(ocrDraft?.timestamp))}
              </label>
              <input
                id="tx-date"
                type="date"
                required
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  markOcrFieldEdited("date");
                }}
                className={fieldClass}
              />
              {!isEditing && (
                <p className="mt-1 text-xs text-muted">
                  Otomatis masuk ke Minggu ke-{computeWeekOfMonth(date)}
                </p>
              )}
            </div>
          </div>

          {isEditing && (
            <div>
              <label
                htmlFor="tx-week"
                  className="block text-xs font-bold text-body"
              >
                Minggu ke- (Week)
              </label>
              <select
                id="tx-week"
                value={week}
                onChange={(e) => setWeek(Number(e.target.value))}
                className={fieldClass}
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
              className="block text-xs font-bold text-body"
            >
              Catatan (opsional) {ocrChip("notes", Boolean(notes))}
            </label>
            <textarea
              id="tx-notes"
              rows={2}
              maxLength={500}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                markOcrFieldEdited("notes");
              }}
              placeholder="Contoh: Makan siang di kantin"
              className={fieldClass}
            />
            {notes.length > 400 && (
              <p className="mt-1 text-right text-xs tabular-nums text-muted">{notes.length}/500 karakter</p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className={`min-h-11 rounded-card border border-hairline-strong px-4 py-2 text-sm font-bold text-primary hover:bg-canvas-soft disabled:bg-hairline disabled:text-faint ${focusRing}`}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || filteredCategories.length === 0}
              className={`min-h-11 rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:bg-primary-deep disabled:cursor-not-allowed disabled:bg-hairline disabled:text-faint ${focusRing}`}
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
