"use client";

import { useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { rupiah } from "@/lib/format";

interface InitialBalanceCardProps {
  currentBalance: number;
  onUpdated: () => Promise<void>;
}

function formatThousands(digits: string): string {
  if (!digits) return "";
  const n = Number(digits);
  return Number.isFinite(n) ? n.toLocaleString("id-ID") : digits;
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

  const rawValue = draftValue ?? String(effectiveBalance);
  const inputValue = formatThousands(rawValue);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = Number(rawValue);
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
    <section className="rounded-card border border-hairline-strong bg-canvas p-5">
      <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
        <div>
          <h2 className="text-xs font-bold tracking-wider text-muted uppercase">
            Pengaturan Saldo Awal (Initial Balance)
          </h2>
          <p className="mt-1 text-sm text-body">
            Saldo awal saat ini:{" "}
            <span className="font-bold tabular-nums text-ink">
              {rupiah(effectiveBalance)}
            </span>{" "}
            — otomatis menjadi{" "}
            <span className="font-medium text-ink">Saldo Last Month</span> di
            bulan pertama pencatatan.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="flex min-w-0 flex-wrap items-center gap-2"
        >
          <label htmlFor="initial-balance-input" className="sr-only">
            Saldo Awal (Rp)
          </label>
          <div className="flex min-h-11 max-w-full items-center rounded-ctrl border border-hairline-strong bg-canvas px-3 focus-within:ring-2 focus-within:ring-primary focus-within:ring-offset-2">
            <span className="text-sm text-muted">Rp</span>
            <input
              id="initial-balance-input"
              type="text"
              inputMode="numeric"
              required
              value={inputValue}
              onChange={(e) =>
                setDraftValue(e.target.value.replace(/\D/g, ""))
              }
              placeholder="0"
              className="w-40 min-w-0 bg-transparent px-2 text-right text-sm tabular-nums text-ink outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex min-h-11 items-center justify-center rounded-ctrl bg-primary px-4 py-2 text-sm font-bold text-on-primary transition-colors hover:bg-primary-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-primary active:bg-forest disabled:cursor-not-allowed disabled:opacity-60"
          >
            {saving ? "Menyimpan..." : "Simpan Saldo Awal"}
          </button>
        </form>
      </div>

      {error && (
        <p role="alert" className="mt-2 text-sm wrap-anywhere text-danger">{error}</p>
      )}
      {success && (
        <p role="status" className="mt-2 text-sm text-primary">{success}</p>
      )}
    </section>
  );
}
