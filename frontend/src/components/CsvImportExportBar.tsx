"use client";

import { useRef, useState } from "react";
import { apiDownload, apiFetch } from "@/lib/api";
import type { CsvImportResponse, TransactionType } from "@/types/transaction";

interface CsvImportExportBarProps {
  year?: number;
  month?: string;
  typeFilter?: TransactionType | "";
  categoryFilter?: string;
  onImported?: () => Promise<void> | void;
}

export function CsvImportExportBar({
  year,
  month,
  typeFilter,
  categoryFilter,
  onImported,
}: CsvImportExportBarProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [result, setResult] = useState<CsvImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExport() {
    try {
      setExporting(true);
      setError(null);
      const params = new URLSearchParams();
      if (year) params.set("year", String(year));
      if (month) params.set("month", month);
      if (typeFilter) params.set("type", typeFilter);
      if (categoryFilter) params.set("category", categoryFilter);
      const qs = params.toString();
      const path = qs
        ? `/api/v1/transactions/export?${qs}`
        : "/api/v1/transactions/export";

      const { blob, filename } = await apiDownload(
        path,
        "cashflow-transactions.csv"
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
        err instanceof Error ? err.message : "Gagal mengekspor transaksi CSV."
      );
      setModalOpen(true);
    } finally {
      setExporting(false);
    }
  }

  async function handleUpload() {
    if (!selectedFile) {
      setError("Pilih file CSV terlebih dahulu.");
      return;
    }

    try {
      setImporting(true);
      setError(null);
      setResult(null);

      const formData = new FormData();
      formData.append("file", selectedFile);

      const resp = await apiFetch<CsvImportResponse>(
        "/api/v1/transactions/import",
        {
          method: "POST",
          body: formData,
        }
      );
      setResult(resp);
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
      if (onImported) {
        await onImported();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Gagal mengimpor file CSV."
      );
    } finally {
      setImporting(false);
    }
  }

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={handleExport}
          disabled={exporting}
          className="inline-flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary disabled:cursor-not-allowed disabled:opacity-60"
        >
          {exporting ? "Mengekspor..." : "Export CSV"}
        </button>
        <button
          type="button"
          onClick={() => {
            setError(null);
            setResult(null);
            setModalOpen(true);
          }}
          className="inline-flex min-h-11 items-center justify-center rounded-ctrl border border-hairline-strong bg-canvas px-4 py-2 text-sm font-bold text-ink transition-colors hover:bg-canvas-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Import CSV
        </button>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">
                Import / Export CSV Transaksi
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Tutup"
                className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-700"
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

            <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
              <p className="font-semibold text-slate-900">
                Susunan Header Kolom CSV Wajib:
              </p>
              <code className="mt-1 block overflow-x-auto rounded bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-800 border border-slate-200">
                Timestamp,Month,Week,Category Cashflow,Nominal,Notes
              </code>
              <p className="mt-2 text-slate-600">
                Mendukung delimiter koma (<code>,</code>) maupun titik koma
                Excel (<code>;</code>), serta berbagai format nominal (contoh:{" "}
                <code>25000</code>, <code>Rp 25.000</code>,{" "}
                <code>Rp. 25.000,-</code>, <code>IDR 1,500,000.50</code>).
                Kategori baru otomatis dibuat sebagai <strong>EXPENSE</strong>{" "}
                dengan{" "}
                <code className="rounded bg-white px-1 py-0.5 font-semibold">
                  is_default: true
                </code>
                .
              </p>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                {error}
              </div>
            )}

            {result && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs text-emerald-800">
                <p className="font-semibold">
                  Berhasil mengimpor {result.imported_count} transaksi.
                </p>
                {result.created_categories.length > 0 && (
                  <div className="mt-2">
                    <p className="font-medium">
                      Kategori baru otomatis dibuat (EXPENSE, is_default: true):
                    </p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {result.created_categories.map((c) => (
                        <span
                          key={c.id}
                          className="inline-flex rounded-full border border-emerald-300 bg-white px-2 py-0.5 text-[11px] font-medium text-emerald-800"
                        >
                          {c.name}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="mt-4">
              <label
                htmlFor="csv-upload-input"
                className="block text-sm font-medium text-slate-700"
              >
                Pilih File CSV
              </label>
              <input
                ref={fileInputRef}
                id="csv-upload-input"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  setError(null);
                }}
                className="mt-1.5 block w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-700 file:mr-3 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                disabled={importing}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={handleUpload}
                disabled={importing || !selectedFile}
                className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {importing ? "Mengimpor..." : "Upload & Import"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
