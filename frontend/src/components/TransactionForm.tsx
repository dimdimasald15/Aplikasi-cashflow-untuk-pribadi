"use client";

import { useState, type FormEvent } from "react";
import { todayDateInput } from "@/lib/format";
import type {
  Category,
  Transaction,
  TransactionPayload,
} from "@/types/transaction";

interface TransactionFormProps {
  categories: Category[];
  initialData?: Transaction | null;
  onSubmit: (payload: TransactionPayload) => Promise<void>;
  onCancel: () => void;
}

export function TransactionForm({
  categories,
  initialData,
  onSubmit,
  onCancel,
}: TransactionFormProps) {
  const defaultCategory =
    initialData?.category ?? categories[0]?.name ?? "Makanan";

  const [amount, setAmount] = useState<string>(
    initialData ? String(initialData.amount) : ""
  );
  const [category, setCategory] = useState<string>(defaultCategory);
  const [date, setDate] = useState<string>(
    initialData?.date ?? todayDateInput()
  );
  const [notes, setNotes] = useState<string>(initialData?.notes ?? "");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    if (notes.trim().length > 500) {
      setError("Catatan maksimal 500 karakter.");
      return;
    }

    try {
      setSubmitting(true);
      await onSubmit({
        amount: parsedAmount,
        category: category.trim(),
        date,
        notes: notes.trim(),
      });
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
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-slate-900">
            {initialData ? "Edit Transaksi" : "Tambah Transaksi"}
          </h2>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>

        {error && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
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
              <label
                htmlFor="tx-category"
                className="block text-sm font-medium text-slate-700"
              >
                Kategori
              </label>
              <select
                id="tx-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-1 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.name}>
                    {cat.name}
                  </option>
                ))}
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
            </div>
          </div>

          <div>
            <label
              htmlFor="tx-notes"
              className="block text-sm font-medium text-slate-700"
            >
              Catatan (Opsional)
            </label>
            <textarea
              id="tx-notes"
              rows={3}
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
              disabled={submitting}
              className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting
                ? "Menyimpan..."
                : initialData
                  ? "Simpan Perubahan"
                  : "Simpan Transaksi"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
