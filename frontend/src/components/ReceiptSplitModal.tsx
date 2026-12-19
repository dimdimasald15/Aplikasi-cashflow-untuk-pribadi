"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/api";
import { extractDateInputFromISO, rupiah } from "@/lib/format";
import type { Category, OcrReceiptResponse } from "@/types/transaction";

interface ReceiptSplitModalProps {
  receipt: OcrReceiptResponse;
  categories: Category[];
  onSaved: (count: number) => void;
  onClose: () => void;
}

interface ItemDraft {
  id: number;
  name: string;
  amount: string;
  category: string;
  selected: boolean;
}

const maxItems = 500;
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const field = `mt-1 block min-h-11 w-full min-w-0 rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink ${focusRing}`;
const outlineButton = `min-h-11 rounded-ctrl border border-hairline-strong px-3 py-2 text-sm font-bold text-primary hover:bg-canvas-soft disabled:opacity-50 ${focusRing}`;

function draftAmount(amount: number) {
  return amount > 0 ? String(Math.round(amount)) : "";
}

export function ReceiptSplitModal({ receipt, categories, onSaved, onClose }: ReceiptSplitModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const nextId = useRef(Math.max(receipt.raw_items.length, 1));
  const saving = useRef(false);
  const [items, setItems] = useState<ItemDraft[]>(() =>
    receipt.raw_items.length > 0
      ? receipt.raw_items.map((item, id) => ({
          id,
          name: item.name,
          amount: draftAmount(item.price),
          category: "",
          selected: false,
        }))
      : [{ id: 0, name: "", amount: "", category: "", selected: false }]
  );
  const [date, setDate] = useState(() => extractDateInputFromISO(receipt.timestamp));
  const [receiptTotal, setReceiptTotal] = useState(() => draftAmount(receipt.nominal));
  const [bulkCategory, setBulkCategory] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const expenseCategories = categories.filter((category) => category.type === "EXPENSE");
  const selectedCount = items.filter((item) => item.selected).length;
  const itemTotal = items.reduce((sum, item) => sum + Number(item.amount), 0);
  const difference = Number(receiptTotal) - itemTotal;

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  function updateItem(id: number, changes: Partial<Omit<ItemDraft, "id">>) {
    setItems((current) => current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  function addItem() {
    const id = nextId.current++;
    setItems((current) => [...current, { id, name: "", amount: "", category: "", selected: false }]);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving.current) return;
    setError(null);

    const total = Number(receiptTotal);
    if (!Number.isSafeInteger(total) || total < 1) {
      setError("Isi total sesuai nominal pada struk.");
      return;
    }
    if (items.length > maxItems) {
      setError("Satu struk dapat memuat maksimal 500 item. Kurangi jumlah baris terlebih dahulu.");
      return;
    }

    const payloadItems = items.map((item) => ({
      name: item.name.trim(),
      amount: Number(item.amount),
      category: item.category,
    }));
    const invalidIndex = payloadItems.findIndex((item) =>
      !item.name || new TextEncoder().encode(item.name).length > 500 ||
      !Number.isSafeInteger(item.amount) || item.amount < 1 ||
      !expenseCategories.some((category) => category.name === item.category)
    );
    if (invalidIndex >= 0) {
      setError(`Periksa nama, nominal, dan kategori item ${invalidIndex + 1}.`);
      return;
    }
    if (difference !== 0) {
      setError("Total item belum sama dengan total struk. Periksa nominal sebelum menyimpan.");
      return;
    }
    if (!receipt.receipt_id) {
      setError("Nota belum tersimpan. Pindai ulang untuk mencatat transaksi per item.");
      return;
    }

    saving.current = true;
    setSubmitting(true);
    try {
      const result = await apiFetch<{ created_count: number }>("/api/v1/transactions/receipt-split", {
        method: "POST",
        body: JSON.stringify({ receipt_id: receipt.receipt_id, date, total, items: payloadItems }),
      });
      onSaved(result.created_count);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Gagal menyimpan transaksi struk.");
    } finally {
      saving.current = false;
      setSubmitting(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="receipt-split-title"
      className="m-auto max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-card border border-hairline-strong bg-canvas p-4 text-ink shadow-overlay backdrop:bg-ink/30 sm:p-6"
      onCancel={(event) => {
        event.preventDefault();
        if (!saving.current) onClose();
      }}
    >
      <h2 id="receipt-split-title" className="text-xl font-bold">Pisah struk per item</h2>
      <p className="mt-1 text-sm wrap-anywhere text-body">
        {receipt.merchant_name && <strong>{receipt.merchant_name} · </strong>}
        Pilih kategori pengeluaran per item. Foto nota yang sama dilampirkan ke semua transaksi.
      </p>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <fieldset disabled={submitting} className="min-w-0 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="min-w-0 text-xs font-bold text-body">
              Tanggal transaksi
              <input type="date" required value={date} onChange={(event) => setDate(event.target.value)} className={field} />
            </label>
            <label className="min-w-0 text-xs font-bold text-body">
              Total sesuai struk (Rp)
              <input type="number" inputMode="numeric" min={1} max={Number.MAX_SAFE_INTEGER} step={1} required
                value={receiptTotal} onChange={(event) => setReceiptTotal(event.target.value)} className={`${field} tabular-nums`} />
            </label>
          </div>
          {expenseCategories.length === 0 && (
            <p className="rounded-card bg-canvas-soft p-3 text-sm text-body">
              Belum ada kategori pengeluaran. Tambahkan kategori di halaman Kategori untuk menyimpan item struk.
            </p>
          )}
          {items.length > 1 && expenseCategories.length > 0 && (
            <div className="flex flex-wrap items-end gap-3 rounded-card bg-mint-50 p-3">
              <label className="flex min-h-11 items-center gap-2 text-sm text-body">
                <input type="checkbox" checked={selectedCount === items.length}
                  onChange={(event) => {
                    const selected = event.target.checked;
                    setItems((current) => current.map((item) => ({ ...item, selected })));
                  }}
                  className={`size-4 accent-primary ${focusRing}`} />
                Pilih semua item
              </label>
              <label className="min-w-0 flex-1 basis-40 text-xs font-bold text-body">
                Kategori untuk item terpilih
                <select value={bulkCategory} onChange={(event) => setBulkCategory(event.target.value)} className={field}>
                  <option value="">Pilih kategori</option>
                  {expenseCategories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
                </select>
              </label>
              <button type="button" disabled={selectedCount === 0 || !bulkCategory} className={outlineButton}
                onClick={() => setItems((current) => current.map((item) =>
                  item.selected ? { ...item, category: bulkCategory, selected: false } : item
                ))}>
                Terapkan ({selectedCount})
              </button>
            </div>
          )}
          <ol className="space-y-3">
            {items.map((item, index) => (
              <li key={item.id} className="space-y-3 rounded-card border border-hairline-strong p-3">
                <div className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-2 text-sm font-bold">
                    {items.length > 1 && expenseCategories.length > 0 && (
                      <input type="checkbox" checked={item.selected}
                        onChange={(event) => updateItem(item.id, { selected: event.target.checked })}
                        className={`size-4 accent-primary ${focusRing}`} />
                    )}
                    Item {index + 1}
                  </label>
                  <button type="button" disabled={items.length === 1}
                    aria-label={`Hapus item ${index + 1}`}
                    onClick={() => setItems((current) => current.filter((row) => row.id !== item.id))}
                    className={`min-h-11 rounded-ctrl px-3 text-sm font-bold text-danger hover:bg-canvas-soft disabled:opacity-40 ${focusRing}`}>
                    Hapus
                  </button>
                </div>
                <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1.5fr)]">
                  <label className="min-w-0 text-xs font-bold text-body">
                    Nama item
                    <input required value={item.name} placeholder="Contoh: Beras"
                      onChange={(event) => updateItem(item.id, { name: event.target.value })} className={field} />
                  </label>
                  <label className="min-w-0 text-xs font-bold text-body">
                    Nominal (Rp)
                    <input type="number" inputMode="numeric" min={1} max={Number.MAX_SAFE_INTEGER} step={1} required
                      value={item.amount} onChange={(event) => updateItem(item.id, { amount: event.target.value })}
                      className={`${field} tabular-nums`} />
                  </label>
                  <label className="min-w-0 text-xs font-bold text-body">
                    Kategori
                    <select required value={item.category} onChange={(event) => updateItem(item.id, { category: event.target.value })} className={field}>
                      <option value="">Pilih kategori</option>
                      {expenseCategories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
                    </select>
                  </label>
                </div>
              </li>
            ))}
          </ol>
          <button type="button" onClick={addItem} disabled={items.length >= maxItems} className={outlineButton}>
            + Tambah item
          </button>
        </fieldset>

        <div className="rounded-card bg-canvas-soft p-3 text-sm text-body">
          <dl className="flex flex-wrap gap-x-5 gap-y-2 tabular-nums">
            <div><dt>Total struk</dt><dd className="font-bold text-ink">{rupiah(Number(receiptTotal))}</dd></div>
            <div><dt>Total item ({items.length})</dt><dd className="font-bold text-ink">{rupiah(itemTotal)}</dd></div>
            <div><dt>Selisih</dt><dd className="font-bold text-ink">{rupiah(difference)}</dd></div>
          </dl>
          <p className="mt-2 text-xs">
            {difference === 0
              ? "Total item cocok dengan total struk."
              : "Cek item terlewat, diskon, atau pajak. Gunakan nominal akhir per item, atau tambah baris untuk biaya lain."}
          </p>
        </div>
        {error && <p role="alert" className="rounded-card border border-danger p-3 text-sm text-danger">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <button type="button" onClick={onClose} disabled={submitting} className={outlineButton}>Batal</button>
          <button type="submit" disabled={submitting || expenseCategories.length === 0}
            className={`min-h-11 rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary hover:bg-primary-deep disabled:opacity-50 ${focusRing}`}>
            {submitting ? "Menyimpan…" : "Simpan semua"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
