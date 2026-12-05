"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { formatIDR } from "@/lib/format";

interface InitialBalanceCardProps {
  currentBalance: number;
  onUpdated: () => Promise<void>;
}

export function InitialBalanceCard({
  currentBalance,
  onUpdated,
}: InitialBalanceCardProps) {
  const { syncedProfile, updateInitialBalance } = useAuth();
  const effectiveBalance = syncedProfile?.initial_balance ?? currentBalance;

  const [draftValue, setDraftValue] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const inputValue = draftValue ?? String(effectiveBalance);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = Number(inputValue);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError("Saldo awal harus bernilai 0 atau lebih.");
      return;
    }

    try {
      setSaving(true);
      await updateInitialBalance(parsed);
      setDraftValue(null);
      await onUpdated();
      setSuccess("Saldo awal diperbarui.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal menyimpan saldo awal."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Pengaturan Saldo Awal (Initial Balance)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Saldo awal saat ini:{" "}
            <span className="font-bold text-slate-900">
              {formatIDR(effectiveBalance)}
            </span>{" "}
            — otomatis menjadi{" "}
            <span className="font-medium text-slate-800">Saldo Last Month</span>{" "}
            di bulan pertama pencatatan.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex flex-wrap items-center gap-2"
        >
          <label htmlFor="initial-balance-input" className="sr-only">
            Saldo Awal (Rp)
          </label>
          <input
            id="initial-balance-input"
            type="number"
            min="0"
            step="any"
            required
            value={inputValue}
            onChange={(e) => setDraftValue(e.target.value)}
            placeholder="0"
            className="w-44 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
          />
          <button
            type="submit"
            disabled={saving}
            className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : "Simpan Saldo Awal"}
          </button>
        </form>
      </div>

      {error && (
        <p className="mt-2 text-xs font-medium text-rose-600">{error}</p>
      )}
      {success && (
        <p className="mt-2 text-xs font-medium text-emerald-700">{success}</p>
      )}
    </section>
  );
}
