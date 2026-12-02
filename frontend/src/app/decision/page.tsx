"use client";

import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { apiFetch } from "@/lib/api";
import { formatIDR } from "@/lib/format";
import type {
  DecisionEvaluateRequest,
  DecisionEvaluateResponse,
} from "@/types/transaction";

const URGENCY_LABELS: Record<number, string> = {
  1: "1 — Sekadar keinginan / impulsif",
  2: "2 — Bisa ditunda beberapa bulan",
  3: "3 — Cukup membantu produktivitas",
  4: "4 — Penting dalam waktu dekat",
  5: "5 — Sangat mendesak / krusial",
};

export default function DecisionPage() {
  const [itemName, setItemName] = useState("");
  const [itemPrice, setItemPrice] = useState("");
  const [urgencyLevel, setUrgencyLevel] = useState<number>(3);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<DecisionEvaluateResponse | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedPrice = Number(itemPrice);
    if (!itemName.trim()) {
      setError("Nama barang wajib diisi.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice <= 0) {
      setError("Harga barang harus lebih besar dari 0.");
      return;
    }

    const payload: DecisionEvaluateRequest = {
      item_name: itemName.trim(),
      item_price: parsedPrice,
      urgency_level: urgencyLevel,
    };

    try {
      setSubmitting(true);
      const data = await apiFetch<DecisionEvaluateResponse>(
        "/api/v1/decision/evaluate",
        {
          method: "POST",
          body: JSON.stringify(payload),
        }
      );
      setResult(data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengevaluasi keputusan."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="space-y-6">
          <div>
            <span className="inline-flex items-center rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">
              Sistem Pendukung Keputusan (SPK)
            </span>
            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              Kalkulator Kelayakan Barang Tersier
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Evaluasi apakah pembelian barang tersier layak dilakukan bulan ini
              berdasarkan saldo kas, free cashflow, rasio investasi, hutang aktif,
              dan tingkat urgensi.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-5">
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
              <h2 className="text-base font-bold text-slate-900">
                Data Barang yang Diinginkan
              </h2>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="item-name"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Nama Barang
                  </label>
                  <input
                    id="item-name"
                    type="text"
                    required
                    maxLength={120}
                    value={itemName}
                    onChange={(e) => setItemName(e.target.value)}
                    placeholder="Contoh: Mechanical Keyboard, Sepatu Lari"
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-price"
                    className="block text-sm font-medium text-slate-700"
                  >
                    Harga Barang (Rp)
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    min="1"
                    step="any"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="Contoh: 750000"
                    className="mt-1 block w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  />
                </div>

                <div>
                  <span className="block text-sm font-medium text-slate-700">
                    Tingkat Urgensi (1–5)
                  </span>
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setUrgencyLevel(level)}
                        className={`rounded-xl border py-2 text-sm font-bold transition-colors ${
                          urgencyLevel === level
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {level}
                      </button>
                    ))}
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    {URGENCY_LABELS[urgencyLevel]}
                  </p>
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting ? "Menganalisis Cashflow..." : "Evaluasi Kelayakan"}
                </button>
              </form>

              <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-600">
                <p className="font-semibold text-slate-800">
                  Ringkasan Aturan SPK:
                </p>
                <ul className="mt-1.5 list-disc space-y-1 pl-4">
                  <li>
                    <strong>Hard Rules (Otomatis HOLD DULU)</strong>: Saldo kas
                    &lt; harga, Free Cashflow &le; 0, atau Hutang aktif &gt; 30%
                    pemasukan dengan urgensi &le; 3.
                  </li>
                  <li>
                    <strong>Weighted Score</strong>: 35% Harga vs Free Cashflow
                    + 25% Rasio Investasi + 20% Urgensi + 20% Buffer Sisa Kas.
                  </li>
                  <li>
                    <strong>Ambang Keputusan</strong>: Skor &ge; 70 &rarr;{" "}
                    <strong>BELI</strong>, Skor &lt; 70 &rarr;{" "}
                    <strong>HOLD DULU</strong>.
                  </li>
                </ul>
              </div>
            </section>

            <section className="space-y-4 lg:col-span-3">
              {!result ? (
                <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <div className="max-w-sm">
                    <p className="text-sm font-semibold text-slate-700">
                      Belum Ada Hasil Evaluasi
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Isi nama barang, harga, dan tingkat urgensi di sebelah kiri
                      lalu klik &ldquo;Evaluasi Kelayakan&rdquo; untuk melihat
                      analisis SPK dari transaksi bulan ini.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  <div
                    className={`rounded-2xl border p-6 shadow-sm ${
                      result.decision === "BELI"
                        ? "border-emerald-200 bg-emerald-50"
                        : "border-amber-200 bg-amber-50"
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                          Rekomendasi untuk {result.item_name} (
                          {formatIDR(result.item_price)})
                        </p>
                        <div className="mt-1 flex items-center gap-3">
                          <span
                            className={`text-3xl font-extrabold tracking-tight ${
                              result.decision === "BELI"
                                ? "text-emerald-700"
                                : "text-amber-800"
                            }`}
                          >
                            {result.decision}
                          </span>
                          <span className="rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-slate-700">
                            {result.hard_rule_passed
                              ? "Hard Rules: Lolos"
                              : "Hard Rules: Terkena Batas Aman"}
                          </span>
                        </div>
                      </div>

                      <div className="rounded-2xl bg-white px-4 py-3 text-center shadow-sm">
                        <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                          Skor SPK
                        </p>
                        <p className="text-2xl font-bold text-slate-900">
                          {result.total_score.toFixed(1)}
                          <span className="text-sm font-normal text-slate-400">
                            /100
                          </span>
                        </p>
                      </div>
                    </div>

                    <ul className="mt-4 space-y-1.5 text-sm text-slate-800">
                      {result.reasons.map((reason, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-600" />
                          <span>{reason}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Rincian Skor Indikator
                    </h3>
                    <div className="mt-4 space-y-4">
                      {result.indicators.map((ind) => (
                        <div key={ind.key}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="font-medium text-slate-800">
                              {ind.label}{" "}
                              <span className="text-xs text-slate-400">
                                (Bobot {Math.round(ind.weight * 100)}%)
                              </span>
                            </span>
                            <span className="font-semibold text-slate-900">
                              {ind.raw_score.toFixed(1)}/100{" "}
                              <span className="text-xs font-normal text-slate-500">
                                (+{ind.weighted_score.toFixed(1)})
                              </span>
                            </span>
                          </div>
                          <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                            <div
                              className="h-full rounded-full bg-blue-600 transition-all"
                              style={{ width: `${Math.min(100, ind.raw_score)}%` }}
                            />
                          </div>
                          <p className="mt-1 text-xs text-slate-500">
                            {ind.detail}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                    <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Snapshot Cashflow ({result.metrics.month})
                    </h3>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Saldo Kas Total</p>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {formatIDR(result.metrics.cash_balance)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Free Cashflow</p>
                        <p
                          className={`mt-0.5 font-bold ${
                            result.metrics.free_cashflow > 0
                              ? "text-emerald-700"
                              : "text-red-600"
                          }`}
                        >
                          {formatIDR(result.metrics.free_cashflow)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">Income Bulan Ini</p>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {formatIDR(result.metrics.monthly_income)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          Expenses Bulan Ini
                        </p>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {formatIDR(result.metrics.monthly_expenses)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          Investasi Bulan Ini
                        </p>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {formatIDR(result.metrics.monthly_investment)}
                        </p>
                      </div>
                      <div className="rounded-xl bg-slate-50 p-3">
                        <p className="text-xs text-slate-500">
                          Hutang Aktif ({result.metrics.debt_to_income_ratio}%)
                        </p>
                        <p className="mt-0.5 font-bold text-slate-900">
                          {formatIDR(result.metrics.monthly_debt_in)}
                        </p>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </section>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
