"use client";

import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { apiFetch } from "@/lib/api";
import { persen, rupiah } from "@/lib/format";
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

const scoreFormat = new Intl.NumberFormat("id-ID", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});
const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const inputStyle = `mt-1.5 block min-h-11 w-full rounded-ctrl border border-hairline-strong bg-canvas px-3 py-2 text-sm text-ink placeholder:text-muted ${focusRing}`;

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

  const isBuy = result?.decision === "BELI";

  return (
    <ProtectedRoute>
      <AppShell>
        <div className="@container space-y-6">
          <header>
            <h1 className="text-[28px] font-bold tracking-tight text-ink">
              SPK Belanja
            </h1>
            <p className="mt-1 text-sm text-body">
              Cek apakah barang tersier bisa dibeli bulan ini berdasarkan arus kas dan tingkat urgensinya.
            </p>
          </header>

          <div className="grid items-start gap-6 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
            <section aria-labelledby="decision-form-title" className="rounded-card border border-hairline-strong bg-canvas p-4 @md:p-6">
              <h2 id="decision-form-title" className="text-xl font-bold text-ink">
                Rencana pembelian
              </h2>

              {error && (
                <div role="alert" className="mt-4 rounded-ctrl border border-danger p-3 text-sm text-danger">
                  {error}
                </div>
              )}

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="item-name"
                    className="block text-xs font-medium text-muted"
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
                    placeholder="Contoh: Sepatu lari"
                    className={inputStyle}
                  />
                </div>

                <div>
                  <label
                    htmlFor="item-price"
                    className="block text-xs font-medium text-muted"
                  >
                    Harga Barang (Rp)
                  </label>
                  <input
                    id="item-price"
                    type="number"
                    inputMode="decimal"
                    min="1"
                    step="any"
                    required
                    value={itemPrice}
                    onChange={(e) => setItemPrice(e.target.value)}
                    placeholder="Contoh: 750000"
                    className={`${inputStyle} tabular-nums`}
                  />
                </div>

                <fieldset>
                  <legend className="text-xs font-medium text-muted">Tingkat Urgensi (1–5)</legend>
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {[1, 2, 3, 4, 5].map((level) => (
                      <label key={level} className="relative block cursor-pointer">
                        <input
                          type="radio"
                          name="urgency"
                          value={level}
                          aria-label={URGENCY_LABELS[level]}
                          checked={urgencyLevel === level}
                          onChange={() => setUrgencyLevel(level)}
                          className="peer sr-only"
                        />
                        <span className="flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas text-sm font-bold text-ink peer-checked:border-primary peer-checked:bg-primary peer-checked:text-on-primary peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-primary">
                          {level}
                        </span>
                      </label>
                    ))}
                  </div>
                  <div className="mt-1.5 flex justify-between gap-2 text-xs text-muted">
                    <span>Bisa ditunda</span>
                    <span>Mendesak</span>
                  </div>
                  <p className="mt-2 text-xs font-medium text-body">
                    {URGENCY_LABELS[urgencyLevel]}
                  </p>
                </fieldset>

                <button
                  type="submit"
                  disabled={submitting}
                  className={`min-h-11 w-full rounded-ctrl bg-primary px-4 py-2.5 text-sm font-bold text-on-primary transition-colors duration-150 hover:bg-primary-deep disabled:cursor-not-allowed disabled:opacity-60 motion-reduce:transition-none ${focusRing}`}
                >
                  {submitting ? "Mengevaluasi…" : "Evaluasi kelayakan"}
                </button>
              </form>

              <details className="mt-6 rounded-card border border-hairline-strong bg-canvas-soft p-4 text-sm text-body">
                <summary className={`cursor-pointer font-bold text-ink ${focusRing}`}>
                  Aturan evaluasi
                </summary>
                <ul className="mt-3 list-disc space-y-2 pl-4">
                  <li>
                    <strong>Batas aman:</strong> HOLD DULU jika Saldo Kas kurang
                    dari harga, Free Cashflow nol atau negatif, atau Hutang aktif
                    melebihi 30% pemasukan dengan urgensi 3 atau lebih rendah.
                  </li>
                  <li>
                    <strong>Skor berbobot:</strong> 35% Harga vs Free Cashflow
                    + 25% Rasio Investasi + 20% Urgensi + 20% Buffer Sisa Kas.
                  </li>
                  <li>
                    <strong>Ambang putusan:</strong> BELI jika skor minimal 70 dan
                    semua batas aman terpenuhi.
                  </li>
                </ul>
              </details>
            </section>

            <section aria-label="Hasil evaluasi" className="min-w-0 space-y-3">
              <p role="status" className="sr-only">
                {!submitting && result && `${result.item_name}: ${result.decision}, skor ${scoreFormat.format(result.total_score)} dari 100.`}
              </p>
              {submitting && (
                <p role="status" className="rounded-card border border-hairline-strong bg-canvas p-4 text-sm text-muted">
                  {result ? "Evaluasi sedang diproses. Hasil sebelumnya masih ditampilkan." : "Evaluasi sedang diproses…"}
                </p>
              )}
              {!result && !submitting && (
                <div className="flex min-h-64 items-center justify-center rounded-card border border-dashed border-hairline-strong bg-canvas p-6 text-center">
                  <div className="max-w-sm">
                    <p className="text-sm font-bold text-ink">
                      Belum ada hasil evaluasi
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Isi rencana pembelian untuk melihat rekomendasi berdasarkan transaksi bulan ini.
                    </p>
                  </div>
                </div>
              )}
              {result && (
                <article className="space-y-6 rounded-card border border-hairline-strong bg-canvas p-4 @md:p-6">
                  <div
                    className={`rounded-card border p-4 @md:p-6 ${
                      isBuy
                        ? "border-primary-deep bg-primary-deep text-on-primary"
                        : "border-hairline-strong bg-canvas-soft text-ink"
                    }`}
                  >
                    <p className="text-xs font-bold tracking-wide uppercase">Rekomendasi</p>
                    <h2 className="mt-1 text-[40px] leading-none font-bold tracking-tight">
                      {result.decision}
                    </h2>
                    <p className="mt-3 text-sm font-bold wrap-anywhere">
                      {result.item_name} · {rupiah(result.item_price)}
                    </p>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-ink">
                      {result.hard_rule_passed ? "Alasan rekomendasi" : "Batas aman yang tidak terpenuhi"}
                    </h3>
                    <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm wrap-anywhere text-body">
                      {result.reasons.map((reason, index) => <li key={index}>{reason}</li>)}
                    </ul>
                  </div>

                  <div className="border-t border-hairline pt-5">
                    <h3 className="text-xl font-bold text-ink">Rincian skor</h3>
                    <ul className="mt-4 space-y-4">
                      {result.indicators.map((ind) => (
                        <li key={ind.key}>
                          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm">
                            <h4 className="font-bold text-ink">{ind.label}</h4>
                            <span className="font-bold tabular-nums text-ink">{scoreFormat.format(ind.raw_score)} / 100</span>
                          </div>
                          <div aria-hidden="true" className="mt-1.5 h-2 overflow-hidden rounded-full bg-mint-100">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${ind.raw_score}%` }}
                            />
                          </div>
                          <p className="mt-1.5 text-xs tabular-nums text-muted">
                            Bobot {Math.round(ind.weight * 100)}% · {scoreFormat.format(ind.weighted_score)} poin
                          </p>
                          <p className="mt-1 text-xs text-body">{ind.detail}</p>
                        </li>
                      ))}
                    </ul>
                    <div className="mt-5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 rounded-card bg-canvas-soft px-4 py-3">
                      <p className="text-sm font-bold text-ink">Skor total (S)</p>
                      <p className="text-2xl leading-tight font-bold tabular-nums text-ink">
                        {scoreFormat.format(result.total_score)} <span className="text-sm font-medium text-muted">/ 100</span>
                      </p>
                    </div>
                  </div>

                  <div className="border-t border-hairline pt-5">
                    <h3 className="text-xl font-bold text-ink">
                      Ringkasan arus kas <span className="text-sm font-medium text-muted">({result.metrics.month})</span>
                    </h3>
                    <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
                      {[
                        { label: "Saldo Kas Total", amount: result.metrics.cash_balance },
                        { label: "Free Cashflow", amount: result.metrics.free_cashflow },
                        { label: "Pemasukan Bulan Ini", amount: result.metrics.monthly_income },
                        { label: "Pengeluaran Bulan Ini", amount: result.metrics.monthly_expenses },
                        { label: "Investasi Bulan Ini", amount: result.metrics.monthly_investment },
                        {
                          label: `Hutang Aktif (${persen(result.metrics.debt_to_income_ratio / 100)})`,
                          amount: result.metrics.monthly_debt_in,
                        },
                      ].map(({ label, amount }) => (
                        <div key={label} className="min-w-0 rounded-card bg-canvas-soft p-3">
                          <dt className="text-xs text-muted">{label}</dt>
                          <dd className="mt-0.5 font-bold wrap-anywhere tabular-nums text-ink">{rupiah(amount)}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                </article>
              )}
            </section>
          </div>
        </div>
      </AppShell>
    </ProtectedRoute>
  );
}
