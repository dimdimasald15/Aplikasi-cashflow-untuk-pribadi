"use client";

import { useEffect, useState } from "react";
import { apiDownload } from "@/lib/api";
import { formatDateID, formatIDR } from "@/lib/format";
import type { Transaction } from "@/types/transaction";

interface ReceiptPreviewModalProps {
  transaction: Transaction;
  onClose: () => void;
}

const MIN_ZOOM = 0.5;
const MAX_ZOOM = 3;
const ZOOM_STEP = 0.25;

function extractBackendReceiptPath(rawUrl?: string): string | null {
  if (!rawUrl) return null;
  const trimmed = rawUrl.trim();
  if (trimmed.startsWith("/api/v1/receipts/")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.pathname.startsWith("/api/v1/receipts/")) {
      return parsed.pathname;
    }
  } catch {
    // non-URL strings return null
  }
  return null;
}

function buildSingleFilename(tx: Transaction, serverFilename?: string): string {
  const extMatch = serverFilename?.match(/\.[a-z0-9]+$/i);
  const ext = extMatch ? extMatch[0].toLowerCase() : ".jpg";
  const safeCat = (tx.category || "nota")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
  return `${tx.date}_${safeCat || "nota"}_${Math.round(tx.amount)}${ext}`;
}

export function ReceiptPreviewModal({
  transaction,
  onClose,
}: ReceiptPreviewModalProps) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [downloadName, setDownloadName] = useState<string>(
    buildSingleFilename(transaction)
  );
  const [zoom, setZoom] = useState<number>(1);
  const [rotation, setRotation] = useState<number>(0);

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    async function loadReceipt() {
      const sourceUrl = transaction.source_image_url?.trim() ?? "";
      if (!sourceUrl) {
        setError("Transaksi ini tidak memiliki gambar nota.");
        setLoading(false);
        return;
      }

      const apiPath = extractBackendReceiptPath(sourceUrl);
      if (!apiPath) {
        setImageUrl(sourceUrl);
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const { blob, filename } = await apiDownload(
          apiPath,
          buildSingleFilename(transaction)
        );
        if (!active) return;

        createdObjectUrl = URL.createObjectURL(blob);
        setImageUrl(createdObjectUrl);
        setDownloadName(buildSingleFilename(transaction, filename));
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Gagal memuat gambar nota tersimpan."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadReceipt();

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [transaction]);

  function handleDownloadSingle() {
    if (!imageUrl) return;
    const anchor = document.createElement("a");
    anchor.href = imageUrl;
    anchor.download = downloadName;
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  }

  function handleOpenInNewTab() {
    if (!imageUrl) return;
    window.open(imageUrl, "_blank", "noopener,noreferrer");
  }

  function handleZoomIn() {
    setZoom((prev) => Math.min(MAX_ZOOM, Number((prev + ZOOM_STEP).toFixed(2))));
  }

  function handleZoomOut() {
    setZoom((prev) => Math.max(MIN_ZOOM, Number((prev - ZOOM_STEP).toFixed(2))));
  }

  function handleRotateRight() {
    setRotation((prev) => (prev + 90) % 360);
  }

  function handleResetTransform() {
    setZoom(1);
    setRotation(0);
  }

  const canActOnImage = !loading && !error && Boolean(imageUrl);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 px-4">
      <div className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              Preview Nota Transaksi
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {formatDateID(transaction.date)} · {transaction.category} ·{" "}
              <span className="font-semibold text-slate-700">
                {formatIDR(transaction.amount)}
              </span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-2 py-1 text-sm text-slate-500 hover:bg-slate-100"
          >
            Tutup
          </button>
        </div>

        {transaction.notes && (
          <p className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
            <span className="font-semibold text-slate-900">Catatan:</span>{" "}
            {transaction.notes}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleZoomOut}
              disabled={!canActOnImage || zoom <= MIN_ZOOM}
              title="Zoom Out"
              aria-label="Zoom Out"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              −
            </button>
            <span className="min-w-[48px] text-center text-xs font-semibold text-slate-700">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              onClick={handleZoomIn}
              disabled={!canActOnImage || zoom >= MAX_ZOOM}
              title="Zoom In"
              aria-label="Zoom In"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              +
            </button>
            <button
              type="button"
              onClick={handleRotateRight}
              disabled={!canActOnImage}
              title="Putar 90 derajat"
              className="ml-1 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ↻ Rotate 90°
            </button>
            <button
              type="button"
              onClick={handleResetTransform}
              disabled={!canActOnImage || (zoom === 1 && rotation === 0)}
              title="Reset zoom dan rotasi"
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Reset
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleOpenInNewTab}
              disabled={!canActOnImage}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Buka di Tab Baru
            </button>
            <button
              type="button"
              onClick={handleDownloadSingle}
              disabled={!canActOnImage}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Download
            </button>
          </div>
        </div>

        <div className="mt-3 overflow-auto rounded-2xl border border-slate-200 bg-slate-100 p-4">
          {loading ? (
            <div className="flex h-64 flex-col items-center justify-center gap-2 text-slate-500">
              <span className="h-7 w-7 animate-spin rounded-full border-4 border-slate-300 border-t-blue-600" />
              <span className="text-xs font-medium">Memuat gambar nota...</span>
            </div>
          ) : error ? (
            <div className="p-6 text-center text-sm text-red-700">{error}</div>
          ) : imageUrl ? (
            <div className="flex min-h-[260px] items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={imageUrl}
                alt={`Nota ${transaction.category} ${transaction.date}`}
                style={{
                  transform: `scale(${zoom}) rotate(${rotation}deg)`,
                  transformOrigin: "center center",
                }}
                className="max-h-[52vh] w-auto object-contain transition-transform duration-150"
              />
            </div>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handleOpenInNewTab}
            disabled={!canActOnImage}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60"
          >
            Buka di Tab Baru
          </button>
          <button
            type="button"
            onClick={handleDownloadSingle}
            disabled={!canActOnImage}
            className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg
              className="h-4 w-4"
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
            Download Nota
          </button>
        </div>
      </div>
    </div>
  );
}
